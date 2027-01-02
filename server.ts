import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import https from "https";
import crypto from "crypto";
import Razorpay from "razorpay";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArg = portArgIndex !== -1 ? Number(process.argv[portArgIndex + 1]) : null;
  const PORT = portFromArg || (process.env.NODE_ENV === "production" && process.env.PORT ? Number(process.env.PORT) : 3000);

  // Razorpay Initialization
  let razorpay: any = null;
  const initRazorpay = () => {
    if (!razorpay && process.env.RAZORPAY_KEY_SECRET) {
      razorpay = new Razorpay({
        key_id: process.env.VITE_RAZORPAY_KEY_ID || "",
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
    }
    return razorpay;
  };

  // Move JSON middleware top-ish but after routes that need raw body (like webhook)
  // Actually, we'll define the webhook first to avoid express.json parsing it prematurely if we were using global middleware.
  // But since we use route-specific raw middleware for the webhook, it's safer to have it before global express.json.

  // Helper: Create Nodemailer Transporter with Yahoo/Gmail deliverability compliance
  const getEmailTransporter = async () => {
    const nodemailer = await import("nodemailer");
    if (process.env.EMAIL_HOST) {
      return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT || "587", 10),
        secure: process.env.EMAIL_SECURE === "true" || process.env.EMAIL_PORT === "465",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });
    }
    return nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  };

  // Helper: Get Sender Address with strict privacy protection and DMARC alignment
  const getSenderFromAddress = () => {
    if (process.env.EMAIL_FROM && process.env.EMAIL_FROM.trim() !== "" && !process.env.EMAIL_FROM.toLowerCase().includes("ganeshtated431")) {
      return process.env.EMAIL_FROM.trim();
    }
    if (process.env.EMAIL_USER && process.env.EMAIL_USER.trim() !== "" && !process.env.EMAIL_USER.toLowerCase().includes("ganeshtated431")) {
      const user = process.env.EMAIL_USER.trim();
      return `"ChessMed Academy" <${user}>`;
    }
    return `"ChessMed Academy" <hello@chessmed.com>`;
  };

  // Helper: Get Safe Reply-To Address that never exposes personal email
  const getSafeReplyToAddress = () => {
    if (process.env.EMAIL_REPLY_TO && process.env.EMAIL_REPLY_TO.trim() !== "" && !process.env.EMAIL_REPLY_TO.toLowerCase().includes("ganeshtated431")) {
      return process.env.EMAIL_REPLY_TO.trim();
    }
    return "hello@chessmed.com";
  };

  // Helper to format international phone number cleanly with a single country code
  const formatServerPhone = (countryCode?: string, phone?: string): string => {
    if (!phone || String(phone).trim() === '' || phone === 'No Phone') return '';
    let clean = String(phone).trim();
    let code = String(countryCode || '').trim();
    if (code && !code.startsWith('+')) code = `+${code}`;

    clean = clean.replace(/^\++/, '+');

    if (code) {
      const digits = code.replace(/\D/g, '');
      if (digits) {
        const doubleRegex = new RegExp(`^(\\+?${digits}[\\s\\-]*)+`);
        clean = clean.replace(doubleRegex, `${code} `).trim();
      }
    } else {
      clean = clean.replace(/^(\+\d{1,3})[\s\-]*\+(\d{1,3})[\s\-]*/, '$1 ');
    }

    if (clean.startsWith('+')) {
      return clean.replace(/^(\+\d{1,4})\s*/, '$1 ').trim();
    }

    if (code) {
      const digits = code.replace(/\D/g, '');
      if (digits && clean.startsWith(digits) && clean.length >= digits.length + 9) {
        return `${code} ${clean.slice(digits.length).trim()}`;
      }
      return `${code} ${clean}`.trim();
    }

    return clean;
  };

  // Persistent server-side store for tournament registrations
  const REGISTRATIONS_FILE = path.join(process.cwd(), "data", "tournament_registrations.json");

  const getStoredRegistrations = (): any[] => {
    try {
      if (fs.existsSync(REGISTRATIONS_FILE)) {
        const data = fs.readFileSync(REGISTRATIONS_FILE, "utf-8");
        const list = JSON.parse(data);
        if (Array.isArray(list)) {
          return list.map(item => ({
            ...item,
            phone: formatServerPhone(item.countryCode, item.phone)
          }));
        }
      }
    } catch (err) {
      console.warn("[STORAGE] Error reading registrations file:", err);
    }
    return [];
  };

  const saveStoredRegistrations = (registrations: any[]): void => {
    try {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
      fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify(registrations, null, 2), "utf-8");
    } catch (err) {
      console.error("[STORAGE] Error saving registrations file:", err);
    }
  };

  const upsertStoredRegistration = (regData: any): any => {
    const current = getStoredRegistrations();
    const email = (regData.email || "").toLowerCase().trim();
    const paymentId = regData.paymentId || regData.razorpayPaymentId || "";
    const orderId = regData.orderId || regData.razorpayOrderId || "";
    const regId = regData.id || `reg_${Date.now()}`;

    // Find existing by ID, paymentId, orderId, or same email
    const index = current.findIndex(item => {
      if (item.id && item.id === regId) return true;
      if (paymentId && (item.paymentId === paymentId || item.razorpayPaymentId === paymentId)) return true;
      if (orderId && (item.orderId === orderId || item.razorpayOrderId === orderId)) return true;
      if (email && item.email && item.email.toLowerCase().trim() === email) return true;
      return false;
    });

    const mergedRecord = {
      id: regId,
      createdAt: regData.createdAt || new Date().toISOString(),
      ...regData,
      phone: formatServerPhone(regData.countryCode, regData.phone),
      paymentStatus: regData.paymentStatus || 'completed',
      verified: true,
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      current[index] = { ...current[index], ...mergedRecord };
    } else {
      current.unshift(mergedRecord);
    }

    saveStoredRegistrations(current);
    return mergedRecord;
  };

  // Persistent server-side store for leads (Trial, Tournament Prep, Contact forms)
  const LEADS_FILE = path.join(process.cwd(), "data", "leads.json");

  const isServerFakeLead = (item: any): boolean => {
    if (!item) return true;
    const id = String(item.id || '').trim().toLowerCase();
    const name = String(item.name || item.studentName || item.parentName || '').trim();
    const email = String(item.email || '').toLowerCase().trim();
    if (
      id.startsWith('reg_player-') || id.startsWith('lead_player-') || id.startsWith('mock_') ||
      id.startsWith('seed_') || id.startsWith('dummy_') || id.startsWith('fake_') || id.includes('player-') ||
      id === 'yqbbo2Z8WBln0Fs53MoI' || id === 'sample'
    ) return true;
    if (item.photoURL && String(item.photoURL).includes('dicebear.com')) return true;
    if ('xp' in item || 'rating' in item || 'streak' in item || 'badges' in item) return true;
    if (/^lead_\d+@gmail\.com$/.test(email) || /^test_\d+@/i.test(email) || email.endsWith('@example.com') || email.endsWith('@test.com') || email === 'tammanadevi119@gmail.com') return true;
    if (/^Student \d+$/i.test(name) || /^Parent \d+$/i.test(name) || /^Mock/i.test(name) || /^Demo User/i.test(name) || /^Fake/i.test(name)) return true;
    return false;
  };

  const getStoredLeads = (): any[] => {
    try {
      if (fs.existsSync(LEADS_FILE)) {
        const data = fs.readFileSync(LEADS_FILE, "utf-8");
        const list = JSON.parse(data);
        if (Array.isArray(list)) {
          return list
            .filter(item => !isServerFakeLead(item))
            .map(item => ({
              ...item,
              phone: formatServerPhone(item.countryCode, item.phone)
            }));
        }
      }
    } catch (err) {
      console.warn("[STORAGE] Error reading leads file:", err);
    }
    return [];
  };

  const saveStoredLeads = (leads: any[]): void => {
    try {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
      const authentic = (leads || []).filter(item => !isServerFakeLead(item));
      fs.writeFileSync(LEADS_FILE, JSON.stringify(authentic, null, 2), "utf-8");
    } catch (err) {
      console.error("[STORAGE] Error saving leads file:", err);
    }
  };

  const upsertStoredLead = (leadData: any): any => {
    if (isServerFakeLead(leadData)) return null;
    const current = getStoredLeads();
    const email = (leadData.email || "").toLowerCase().trim();
    const phone = (leadData.phone || "").trim();
    const leadId = leadData.id || `lead_${Date.now()}`;

    // Contact messages are always separate records; a booking only merges with the same kind of booking.
    const source = String(leadData.source || "trial_form");
    const index = current.findIndex(item => {
      if (item.id && item.id === leadId) return true;
      if (source === "contact_form" || String(item.source || "trial_form") !== source) return false;
      if (email && item.email && item.email.toLowerCase().trim() === email) return true;
      if (phone && item.phone && item.phone.trim() === phone) return true;
      return false;
    });

    const mergedRecord = {
      id: leadId,
      createdAt: leadData.createdAt || new Date().toISOString(),
      ...leadData,
      phone: formatServerPhone(leadData.countryCode, leadData.phone),
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      current[index] = { ...current[index], ...mergedRecord };
    } else {
      current.unshift(mergedRecord);
    }

    saveStoredLeads(current);
    return mergedRecord;
  };

  // Persistent server-side store for PlayZone Shop Orders (Physical Prizes)
  const SHOP_ORDERS_FILE = path.join(process.cwd(), "data", "shop_orders.json");

  const getStoredShopOrders = (): any[] => {
    try {
      if (fs.existsSync(SHOP_ORDERS_FILE)) {
        const data = fs.readFileSync(SHOP_ORDERS_FILE, "utf-8");
        const list = JSON.parse(data);
        return Array.isArray(list) ? list : [];
      }
    } catch (err) {
      console.warn("[STORAGE] Error reading shop orders file:", err);
    }
    return [];
  };

  const saveStoredShopOrders = (orders: any[]): void => {
    try {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
      fs.writeFileSync(SHOP_ORDERS_FILE, JSON.stringify(orders, null, 2), "utf-8");
    } catch (err) {
      console.error("[STORAGE] Error saving shop orders file:", err);
    }
  };

  const upsertStoredShopOrder = (orderData: any): any => {
    const current = getStoredShopOrders();
    const orderId = orderData.id || `order_${Date.now()}`;
    const orderNumber = orderData.orderNumber || `ORD-${Date.now().toString().slice(-6)}`;

    const index = current.findIndex(item => item.id === orderId || (item.orderNumber && item.orderNumber === orderNumber));

    const mergedRecord = {
      id: orderId,
      orderNumber,
      createdAt: orderData.createdAt || new Date().toISOString(),
      status: orderData.status || 'pending_dispatch',
      ...orderData,
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      current[index] = { ...current[index], ...mergedRecord };
    } else {
      current.unshift(mergedRecord);
    }

    saveStoredShopOrders(current);
    return mergedRecord;
  };

  // Persistent server-side store for Website Analytics & Visitor Traffic
  const ANALYTICS_EVENTS_FILE = path.join(process.cwd(), "data", "analytics_events.json");
  const ANALYTICS_CONFIG_FILE = path.join(process.cwd(), "data", "analytics_config.json");

  const getStoredAnalyticsConfig = (): { gaMeasurementId: string } => {
    try {
      if (fs.existsSync(ANALYTICS_CONFIG_FILE)) {
        const raw = fs.readFileSync(ANALYTICS_CONFIG_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        return {
          gaMeasurementId: parsed.gaMeasurementId || process.env.VITE_GA_MEASUREMENT_ID || ""
        };
      }
    } catch (err) {
      console.warn("[ANALYTICS] Error reading config file:", err);
    }
    return {
      gaMeasurementId: process.env.VITE_GA_MEASUREMENT_ID || ""
    };
  };

  const saveStoredAnalyticsConfig = (config: { gaMeasurementId: string }): void => {
    try {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
      fs.writeFileSync(ANALYTICS_CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
    } catch (err) {
      console.error("[ANALYTICS] Error saving config file:", err);
    }
  };

  const getStoredAnalyticsEvents = (): any[] => {
    try {
      if (fs.existsSync(ANALYTICS_EVENTS_FILE)) {
        const raw = fs.readFileSync(ANALYTICS_EVENTS_FILE, "utf-8");
        const list = JSON.parse(raw);
        return Array.isArray(list) ? list : [];
      }
    } catch (err) {
      console.warn("[ANALYTICS] Error reading events file:", err);
    }
    return [];
  };

  const saveStoredAnalyticsEvents = (events: any[]): void => {
    try {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
      fs.writeFileSync(ANALYTICS_EVENTS_FILE, JSON.stringify(events, null, 2), "utf-8");
    } catch (err) {
      console.error("[ANALYTICS] Error saving events file:", err);
    }
  };

  const recordAnalyticsEvent = (eventData: any): any => {
    const events = getStoredAnalyticsEvents();
    // Cap at 10,000 events to prevent excessive file size while retaining comprehensive history
    if (events.length >= 10000) {
      events.splice(0, events.length - 8000);
    }
    const newRecord = {
      id: eventData.id || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: eventData.timestamp || new Date().toISOString(),
      ...eventData
    };
    events.push(newRecord);
    saveStoredAnalyticsEvents(events);
    return newRecord;
  };

  // Confirmation email deduplication cache (prevents multiple confirmation emails on same payment/order/email)
  const sentConfirmationEmails = new Map<string, number>();

  const isRecentlySent = (email: string, orderId?: string, paymentId?: string, tournament?: string): boolean => {
    const now = Date.now();
    const tenMinutes = 10 * 60 * 1000;
    
    // Purge expired keys older than 10 minutes
    for (const [k, timestamp] of sentConfirmationEmails.entries()) {
      if (now - timestamp > tenMinutes) {
        sentConfirmationEmails.delete(k);
      }
    }

    const keys: string[] = [];
    if (orderId && orderId.trim()) keys.push(`order_${orderId.trim()}`);
    if (paymentId && paymentId.trim()) keys.push(`pay_${paymentId.trim()}`);
    if (email && email.trim()) keys.push(`em_${email.trim().toLowerCase()}_${tournament || 'default'}`);

    for (const k of keys) {
      if (sentConfirmationEmails.has(k)) {
        return true;
      }
    }
    return false;
  };

  const markConfirmationSent = (email: string, orderId?: string, paymentId?: string, tournament?: string): void => {
    const now = Date.now();
    if (orderId && orderId.trim()) sentConfirmationEmails.set(`order_${orderId.trim()}`, now);
    if (paymentId && paymentId.trim()) sentConfirmationEmails.set(`pay_${paymentId.trim()}`, now);
    if (email && email.trim()) sentConfirmationEmails.set(`em_${email.trim().toLowerCase()}_${tournament || 'default'}`, now);
  };

  // Helper: Send Confirmation Email (Strictly deduplicated)
  const sendEmail = async (
    email: string, 
    name: string, 
    tournament: string = "ChessMed Sunday Grand Rapid Championship", 
    link: string = "https://lichess.org/tournament/HcugPUZ2", 
    host: string = "academy.chessmed.com",
    dateStr: string = "Sunday, October 25, 2026 at 11:00 AM IST",
    orderId?: string,
    paymentId?: string
  ) => {
    try {
      if (!email || !email.includes("@")) {
        return { status: "invalid_email" };
      }

      // Check deduplication
      if (isRecentlySent(email, orderId, paymentId, tournament)) {
        console.log(`[EMAIL DEDUPLICATED] Skipping duplicate confirmation email for ${email} (Order: ${orderId || 'N/A'}, Pay: ${paymentId || 'N/A'})`);
        return { status: "already_sent" };
      }

      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("[EMAIL WARNING] SMTP credentials missing (EMAIL_USER / EMAIL_PASS). Skipping send.");
        markConfirmationSent(email, orderId, paymentId, tournament);
        return { status: "logged_no_credentials" };
      }

      const transporter = await getEmailTransporter();
      const senderFrom = getSenderFromAddress();

      const tournamentName = tournament || "ChessMed Sunday Grand Rapid Championship";
      const arenaLink = link || "https://lichess.org/tournament/HcugPUZ2";
      const scheduleDate = dateStr || "Sunday, October 25, 2026 at 11:00 AM IST";

      const mailOptions = {
        from: senderFrom,
        replyTo: getSafeReplyToAddress(),
        to: email,
        subject: `Registration Confirmed: ${tournamentName}`,
        text: `Hello ${name},\n\nYour registration for ${tournamentName} has been confirmed.\n\nTournament Schedule: ${scheduleDate}\nArena Link: ${arenaLink}\n\nJoin Steps:\n1. If you don't have a Lichess account, sign up at https://lichess.org/signup\n2. Make sure you are logged in to Lichess.\n3. Open the arena link (${arenaLink}) and click the 'Join' button.\n\nBest regards,\nChessMed Academy Team\nhttps://chessmed.com`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <div style="background: #22C55E; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 24px;">Registration Confirmed!</h1>
              <p style="color: #f0fdf4; margin: 6px 0 0 0; font-size: 14px;">Official Arena Entry Pass</p>
            </div>
            <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 10px 10px; background: #ffffff;">
              <p style="font-size: 15px;">Hello <strong>${name}</strong>,</p>
              <p style="font-size: 14px; color: #475569;">Your registration for <strong>${tournamentName}</strong> has been successfully confirmed.</p>
              
              <div style="background: #f8fafc; padding: 25px; border-radius: 10px; margin: 25px 0; border: 1px solid #e2e8f0;">
                <p style="margin: 0 0 8px 0; font-weight: bold; color: #1e293b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Tournament Schedule:</p>
                <p style="margin: 0; color: #0f172a; font-size: 17px; font-weight: 700;">📅 ${scheduleDate}</p>
                
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                
                <p style="margin: 0 0 8px 0; font-weight: bold; color: #1e293b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Official Tournament Arena Link:</p>
                <div style="margin: 12px 0;">
                  <a href="${arenaLink}" style="display: inline-block; background: #22C55E; color: white; padding: 12px 25px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 15px;">Join Tournament Now →</a>
                </div>
                <p style="margin: 10px 0 0 0; font-size: 13px; color: #64748b; word-break: break-all;">
                  Direct Arena Link: <a href="${arenaLink}" style="color: #16a34a; font-weight: 600; text-decoration: underline;">${arenaLink}</a>
                </p>
              </div>

              <p style="font-weight: bold; color: #1e293b; font-size: 14px;">Steps to Join the Tournament:</p>
              <ol style="color: #475569; line-height: 1.7; padding-left: 20px; font-size: 14px;">
                <li>Don't have a Lichess account? Register free in 30 seconds at <a href="https://lichess.org/signup" style="color: #22C55E; font-weight: bold; text-decoration: underline;">https://lichess.org/signup</a>.</li>
                <li>Make sure you are logged into your Lichess account.</li>
                <li>Visit the official tournament link: <a href="${arenaLink}" style="color: #22C55E; font-weight: bold; text-decoration: underline;">${arenaLink}</a>.</li>
                <li><strong>Click on the green "Join" button before the start time.</strong> Your matches will automatically pair once the tournament begins!</li>
              </ol>

              <div style="margin-top: 30px; padding: 20px; background: #FFFEEB; border: 1px solid #FDE68A; border-radius: 10px; text-align: center;">
                <p style="margin: 0 0 8px 0; font-weight: bold; color: #92400E; font-size: 14px;">Level Up Your Game! ♟️</p>
                <p style="margin: 0; color: #B45309; font-size: 13px;">Want to perform your best in the championship? Book a free demo class to sharpen your tactical skills with our masters.</p>
                <a href="https://${host}/book-free-trial" style="display: inline-block; margin-top: 12px; color: #22C55E; font-weight: bold; text-decoration: underline; font-size: 13px;">Book Your Free Demo Now →</a>
              </div>

              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
              <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">This is an automated confirmation from ChessMed Academy Verified Payments.<br>Support: hello@chessmed.com</p>
            </div>
          </div>
        `,
      };

      await transporter.sendMail(mailOptions);
      markConfirmationSent(email, orderId, paymentId, tournament);
      console.log(`[EMAIL SUCCESS] Sent confirmation to ${email} with arena link ${arenaLink} and date ${scheduleDate}`);
      return { status: "sent" };
    } catch (error) {
      console.error("[EMAIL ERROR]", error);
      throw error;
    }
  };

  // API Route: Razorpay Webhook (The ultimate automation)
  app.post("/api/webhook/razorpay", express.raw({ type: 'application/json' }), async (req, res) => {
    const crypto = await import("crypto");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"] as string;
    
    if (secret && signature) {
      const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(req.body)
        .digest("hex");

      if (signature !== expectedSignature) {
        console.error("[WEBHOOK ERROR] Invalid signature. Check RAZORPAY_WEBHOOK_SECRET.");
        return res.status(400).send("Invalid signature");
      }
      console.log("[WEBHOOK] Signature verified successfully.");
    } else {
      console.warn("[WEBHOOK WARNING] Signature or Secret missing. Verification skipped.");
    }

    // Convert raw body back to object for logic
    let body;
    try {
      body = JSON.parse(req.body.toString());
    } catch (e) {
      return res.status(400).send("Invalid JSON");
    }

    const event = body.event;
    console.log(`[RAZORPAY WEBHOOK] Received event: ${event}`);

    if (event === "payment.captured" || event === "order.paid") {
      const payment = body.payload.payment?.entity || body.payload.order?.entity || {};
      // XP can no longer be bought. Old XP top-up orders (notes.packId) are not tournament registrations
      // and never add XP here - just acknowledge them.
      if (payment.notes?.packId) {
        console.log(`[RAZORPAY WEBHOOK] Ignoring XP top-up payment ${payment.id || ""} (XP purchases are discontinued).`);
        return res.json({ status: "ok" });
      }
      const email = (payment.email || payment.notes?.email || "").trim().toLowerCase();
      const phone = payment.contact || payment.notes?.phone || "";
      const name = payment.notes?.player_name || payment.notes?.studentName || payment.notes?.name || "Chess Champion";
      const tournament = payment.notes?.tournament_name || payment.notes?.tournament || "ChessMed Sunday Grand Rapid Championship";
      const link = "https://lichess.org/tournament/HcugPUZ2";
      const tournamentDate = "Sunday, October 25, 2026 at 11:00 AM IST";
      const paymentId = payment.id || "";
      const orderId = payment.order_id || "";
      
      console.log(`[WEBHOOK SUCCESS] Payment event ${event} (${paymentId}) for ${email}. Recording registration & updating status...`);

      // 1. Always record in local server persistent store
      try {
        upsertStoredRegistration({
          id: `reg_${orderId || paymentId || Date.now()}`,
          name: name,
          studentName: name,
          email: email,
          phone: phone,
          countryCode: "+91",
          country: payment.notes?.country || "India",
          lichessUsername: payment.notes?.lichessUsername || payment.notes?.lichess || "",
          tournamentName: tournament,
          tournamentDate: tournamentDate,
          tournamentTime: "11:00 AM IST",
          amount: payment.amount ? payment.amount / 100 : 199,
          currency: payment.currency || "INR",
          paymentMethod: "razorpay",
          paymentId: paymentId,
          orderId: orderId,
          razorpayPaymentId: paymentId,
          razorpayOrderId: orderId,
          paymentStatus: "completed",
          status: "confirmed",
          verified: true,
          whatsappConsent: true,
          whatsappSent: false,
          createdAt: new Date().toISOString(),
          registeredAt: new Date().toISOString()
        });
        console.log(`[WEBHOOK STORAGE] Successfully saved registration for ${email} (${paymentId}) to server store.`);
      } catch (storeErr) {
        console.warn("[WEBHOOK STORAGE WARNING]", storeErr);
      }

      // 2. Try Firestore database update if available
      try {
        const fs = await import("fs");
        const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
        if (fs.existsSync(firebaseConfigPath)) {
          const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));
          const admin = await import("firebase-admin");
          const { getApps, initializeApp } = await import("firebase-admin/app");
          const { getFirestore } = await import("firebase-admin/firestore");

          if (getApps().length === 0) {
            initializeApp({
              projectId: firebaseConfig.projectId
            });
          }

          const db = getFirestore(firebaseConfig.firestoreDatabaseId);
          const collectionsToCheck = ["tournament-registrations", "tournament_registrations"];
          let updatedCount = 0;

          for (const colName of collectionsToCheck) {
            if (email) {
              const emailSnap = await db.collection(colName).where("email", "==", email).get();
              for (const docSnap of emailSnap.docs) {
                await docSnap.ref.update({
                  paymentStatus: "completed",
                  verified: true,
                  verifiedAt: new Date().toISOString(),
                  razorpayPaymentId: paymentId,
                  razorpayOrderId: orderId
                });
                updatedCount++;
                console.log(`[WEBHOOK DB UPDATE] Updated ${colName}/${docSnap.id} to completed`);
              }
            }
          }
          console.log(`[WEBHOOK] Auto-verified ${updatedCount} registration(s) in Firestore.`);
        }
      } catch (dbErr: any) {
        console.warn("[WEBHOOK DB NOTICE] Notice during Firestore update:", dbErr?.message || dbErr);
      }

      // 3. Send automated confirmation email (ONLY once per payment/order/email)
      // We send on payment.captured; on order.paid we skip if payment.captured handled it
      if (email && event === "payment.captured") {
        try {
          await sendEmail(
            email, 
            name, 
            tournament, 
            link, 
            req.headers.host || "academy.chessmed.com", 
            tournamentDate,
            orderId,
            paymentId
          );
        } catch (mailErr) {
          console.error("[WEBHOOK EMAIL ERROR]", mailErr);
        }
      }
    }

    res.json({ status: "ok" });
  });

  // CORS for the Android app (Capacitor WebView origin). Only these exact origins are allowed;
  // website requests (same-origin) and all other origins are unaffected.
  const APP_ORIGINS = new Set(["https://localhost", "capacitor://localhost"]);
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && APP_ORIGINS.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Max-Age", "86400");
      if (req.method === "OPTIONS") return res.sendStatus(204);
    }
    next();
  });

  // Global parse JSON for all other routes
  // Bigger body limit only for the admin message editor (it uploads one compressed image).
  const jsonDefault = express.json();
  const jsonLarge = express.json({ limit: "2mb" });
  app.use((req, res, next) => (req.path === "/api/admin/app-messages" ? jsonLarge : jsonDefault)(req, res, next));

  // ===== Account verification: email OTP + phone confirmation =====
  const getVerifyAdmin = async () => {
    const { getApps, initializeApp } = await import("firebase-admin/app");
    const { getAuth } = await import("firebase-admin/auth");
    const { getFirestore } = await import("firebase-admin/firestore");
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf-8"));
    if (getApps().length === 0) initializeApp({ projectId: cfg.projectId });
    return { adminAuth: getAuth(), adminDb: getFirestore(cfg.firestoreDatabaseId) };
  };

  const requireFirebaseUser = async (req: any) => {
    const header = String(req.headers.authorization || "");
    const idToken = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!idToken) throw Object.assign(new Error("Not signed in"), { status: 401 });
    const { adminAuth, adminDb } = await getVerifyAdmin();
    let decoded: any;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      throw Object.assign(new Error("Invalid session"), { status: 401 });
    }
    return { decoded, adminAuth, adminDb };
  };

  const hashOtp = (uid: string, code: string) =>
    crypto.createHash("sha256").update(uid + ":" + code + ":chessmed_otp").digest("hex");

  const verifyErrorResponse = (res: any, err: any, fallback: string) => {
    console.error("Verification error:", err?.message || err);
    if (err?.status === 401) return res.status(401).json({ error: "Please sign in again." });
    return res.status(500).json({ error: fallback });
  };

  app.post("/api/verify/email/send", async (req, res) => {
    try {
      const { decoded, adminDb } = await requireFirebaseUser(req);
      const email = decoded.email;
      if (!email) return res.status(400).json({ error: "This account has no email address." });
      if (decoded.email_verified) return res.json({ ok: true, alreadyVerified: true });

      const ref = adminDb.collection("email_verification_codes").doc(decoded.uid);
      const snap = await ref.get();
      const prev: any = snap.exists ? snap.data() : null;
      const now = Date.now();
      if (prev?.lastSentAt && now - prev.lastSentAt < 60 * 1000) {
        return res.status(429).json({ error: "Please wait a minute before requesting another code." });
      }
      const inWindow = prev?.windowStart && now - prev.windowStart < 60 * 60 * 1000;
      const sentThisHour = inWindow ? prev.sendCount || 0 : 0;
      if (sentThisHour >= 5) {
        return res.status(429).json({ error: "Too many codes requested. Please try again in an hour." });
      }

      const code = String(crypto.randomInt(100000, 1000000));
      await ref.set({
        codeHash: hashOtp(decoded.uid, code),
        expiresAt: now + 10 * 60 * 1000,
        attempts: 0,
        lastSentAt: now,
        windowStart: inWindow ? prev.windowStart : now,
        sendCount: sentThisHour + 1,
      });

      const transporter = await getEmailTransporter();
      await transporter.sendMail({
        from: getSenderFromAddress(),
        replyTo: getSafeReplyToAddress(),
        to: email,
        subject: code + " is your ChessMed verification code",
        text: "Your ChessMed verification code is " + code + ". It expires in 10 minutes. If you did not create a ChessMed account, you can ignore this email.",
        html: '<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px">'
          + '<h2 style="margin:0 0 12px;color:#0f172a">Verify your ChessMed account</h2>'
          + '<p style="color:#334155;margin:0">Enter this code to finish creating your account:</p>'
          + '<p style="font-size:32px;font-weight:800;letter-spacing:8px;color:#059669;margin:20px 0">' + code + '</p>'
          + '<p style="color:#64748b;font-size:13px;margin:0">The code expires in 10 minutes. If you did not create a ChessMed account, you can ignore this email.</p>'
          + '</div>',
      });
      res.json({ ok: true });
    } catch (err: any) {
      verifyErrorResponse(res, err, "Could not send the code. Please try again.");
    }
  });

  app.post("/api/verify/email/check", async (req, res) => {
    try {
      const { decoded, adminAuth, adminDb } = await requireFirebaseUser(req);
      const code = String(req.body?.code || "").trim();
      const ref = adminDb.collection("email_verification_codes").doc(decoded.uid);
      const snap = await ref.get();
      if (!snap.exists) return res.status(400).json({ error: "Please request a new code." });
      const data: any = snap.data();
      if (Date.now() > data.expiresAt) return res.status(400).json({ error: "This code has expired. Please request a new one." });
      if ((data.attempts || 0) >= 5) return res.status(429).json({ error: "Too many wrong attempts. Please request a new code." });
      if (hashOtp(decoded.uid, code) !== data.codeHash) {
        await ref.update({ attempts: (data.attempts || 0) + 1 });
        return res.status(400).json({ error: "That code is not correct. Please check and try again." });
      }
      await adminAuth.updateUser(decoded.uid, { emailVerified: true });
      await ref.delete();
      await adminDb.collection("play_users").doc(decoded.uid).set({ emailVerified: true }, { merge: true });
      res.json({ ok: true });
    } catch (err: any) {
      verifyErrorResponse(res, err, "Could not verify the code. Please try again.");
    }
  });

  // Removes the temporary phone-only login used for the SMS check (never a real account)
  const removeTempPhoneUser = async (adminAuth: any, phoneUid: string, accountUid: string) => {
    if (!phoneUid || phoneUid === accountUid) return;
    try {
      const temp = await adminAuth.getUser(phoneUid);
      const phoneOnly = !temp.email && temp.providerData.every((p: any) => p.providerId === "phone");
      if (phoneOnly) await adminAuth.deleteUser(phoneUid);
    } catch (cleanupErr: any) {
      console.warn("Temp phone user cleanup skipped:", cleanupErr?.message);
    }
  };

  // Firebase test number for Google Play reviewers (fixed code, no real SMS). It may be shared by many test accounts.
  const REVIEW_TEST_NUMBERS = new Set(["+16505553434"]);

  const PHONE_TAKEN_MESSAGE = "This phone number is already linked to another ChessMed account. Please use a different number.";

  app.post("/api/verify/phone/confirm", async (req, res) => {
    try {
      const { decoded, adminAuth, adminDb } = await requireFirebaseUser(req);
      const phoneIdToken = String(req.body?.phoneIdToken || "");
      if (!phoneIdToken) return res.status(400).json({ error: "Phone verification failed. Please try again." });
      let phoneDecoded: any;
      try {
        phoneDecoded = await adminAuth.verifyIdToken(phoneIdToken);
      } catch {
        return res.status(400).json({ error: "Phone verification failed. Please try again." });
      }
      const phone = phoneDecoded.phone_number;
      if (!phone) return res.status(400).json({ error: "Phone verification failed. Please try again." });
      if (phoneDecoded.auth_time && Date.now() / 1000 - phoneDecoded.auth_time > 15 * 60) {
        await removeTempPhoneUser(adminAuth, phoneDecoded.uid, decoded.uid);
        return res.status(400).json({ error: "Phone verification expired. Please verify again." });
      }

      // One phone number per account: also catches accounts verified before this rule existed
      const isReviewTestNumber = REVIEW_TEST_NUMBERS.has(phone);
      const earlier = isReviewTestNumber ? null : await adminDb.collection("private_user_contacts").where("phone", "==", phone).limit(5).get();
      if (earlier && earlier.docs.some((d: any) => d.id !== decoded.uid)) {
        await removeTempPhoneUser(adminAuth, phoneDecoded.uid, decoded.uid);
        return res.status(409).json({ error: PHONE_TAKEN_MESSAGE });
      }

      // Private registry of verified numbers (doc id = number). The transaction stops two accounts claiming it at once.
      const numberRef = adminDb.collection("verified_phone_numbers").doc(phone);
      const contactRef = adminDb.collection("private_user_contacts").doc(decoded.uid);
      let taken = false;
      if (!isReviewTestNumber) await adminDb.runTransaction(async (tx: any) => {
        const numberSnap = await tx.get(numberRef);
        const contactSnap = await tx.get(contactRef);
        if (numberSnap.exists && numberSnap.data()?.uid !== decoded.uid) {
          taken = true;
          return;
        }
        // If this account had a different verified number before, release it
        const previous = contactSnap.exists ? contactSnap.data()?.phone : null;
        if (previous && previous !== phone) {
          const prevRef = adminDb.collection("verified_phone_numbers").doc(previous);
          const prevSnap = await tx.get(prevRef);
          if (prevSnap.exists && prevSnap.data()?.uid === decoded.uid) tx.delete(prevRef);
        }
        tx.set(numberRef, { uid: decoded.uid, verifiedAt: new Date().toISOString() });
      });
      if (taken) {
        await removeTempPhoneUser(adminAuth, phoneDecoded.uid, decoded.uid);
        return res.status(409).json({ error: PHONE_TAKEN_MESSAGE });
      }

      const account = await adminAuth.getUser(decoded.uid);
      await adminAuth.setCustomUserClaims(decoded.uid, { ...(account.customClaims || {}), phoneVerified: true });
      const verifiedAt = new Date().toISOString();
      // play_users is publicly readable (leaderboards), so the number itself is kept in a private collection
      await contactRef.set(
        { phone, phoneVerifiedAt: verifiedAt, email: account.email || "", updatedAt: verifiedAt },
        { merge: true }
      );
      await adminDb.collection("play_users").doc(decoded.uid).set({ phoneVerified: true }, { merge: true });

      await removeTempPhoneUser(adminAuth, phoneDecoded.uid, decoded.uid);
      res.json({ ok: true });
    } catch (err: any) {
      verifyErrorResponse(res, err, "Could not confirm your phone number. Please try again.");
    }
  });
  // ===== End account verification =====

  // ===== Account deletion (required by Google Play) =====
  app.post("/api/account/delete", async (req, res) => {
    try {
      const { decoded, adminAuth, adminDb } = await requireFirebaseUser(req);
      const uid = decoded.uid;

      // Personal game data linked to this user
      for (const col of ["play_activities", "play_attempts", "play_guess_logs"]) {
        let snap = await adminDb.collection(col).where("userId", "==", uid).limit(400).get();
        while (!snap.empty) {
          const batch = adminDb.batch();
          snap.docs.forEach((d: any) => batch.delete(d.ref));
          await batch.commit();
          snap = await adminDb.collection(col).where("userId", "==", uid).limit(400).get();
        }
      }

      // Refer & Earn data: own code and the record of a code this account used
      const ownCodes = await adminDb.collection("play_referral_codes").where("uid", "==", uid).get();
      for (const d of ownCodes.docs) await d.ref.delete();
      await adminDb.collection("play_referrals").doc(uid).delete();

      // Free this account's verified phone number so it can be used again
      const ownedNumbers = await adminDb.collection("verified_phone_numbers").where("uid", "==", uid).get();
      for (const d of ownedNumbers.docs) await d.ref.delete();

      // Profile, private contact details and pending codes
      await adminDb.collection("play_users").doc(uid).delete();
      await adminDb.collection("private_user_contacts").doc(uid).delete();
      await adminDb.collection("email_verification_codes").doc(uid).delete();

      // The login itself
      await adminAuth.deleteUser(uid);

      console.log("Account deleted:", uid);
      res.json({ ok: true });
    } catch (err: any) {
      verifyErrorResponse(res, err, "Could not delete the account. Please contact hello@chessmed.com.");
    }
  });
  // ===== End account deletion =====

  // ---------------------------------------------------------------------------------------------------------------
  // Refer & Earn (badges only, no XP). A referral counts ONLY here on the server, and only after the friend has
  // done a real activity (a Daily Quiz attempt or an XP-earning game). play_referral_codes.rewarded = how many
  // friends joined and played; the app turns that into the referral badges.
  // Data (server-only; firestore.rules' default-deny blocks all client access):
  //   play_referral_codes/{CODE} = { uid, createdAt, invited, rewarded }
  //   play_referrals/{friendUid}  = { referrerUid, code, status: 'pending' | 'rewarded', claimedAt, rewardedAt }
  // No XP or prizes are given for referrals, so this does not touch the XP-for-prizes economy.
  // ---------------------------------------------------------------------------------------------------------------
  // Rewards are BADGES only (no XP), so referrals can't be farmed into prizes. Badges are worked out in the app
  // from the counts below: 1/3/5/10/25 friends who joined and played (+ "Invited Player" for the friend).
  const REFERRALS_ENABLED = true; // master switch: set to false (and deploy) to hide Refer & Earn
  const REFERRAL_NEW_ACCOUNT_DAYS = 7; // only accounts younger than this can enter a code
  const REFERRAL_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

  const referralAdmin = async () => {
    const { getApps, initializeApp } = await import("firebase-admin/app");
    const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
    const { getAuth } = await import("firebase-admin/auth");
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf-8"));
    if (getApps().length === 0) initializeApp({ projectId: cfg.projectId });
    return { db: getFirestore(cfg.firestoreDatabaseId), auth: getAuth(), FieldValue };
  };

  /** Verifies the Firebase ID token in "Authorization: Bearer <token>". Guests are rejected unless allowGuest. */
  const requireUser = async (req: express.Request, opts: { allowGuest?: boolean } = {}) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!m) throw Object.assign(new Error("Please sign in."), { status: 401 });
    const admin = await referralAdmin();
    const decoded = await admin.auth.verifyIdToken(m[1]).catch(() => null);
    if (!decoded) throw Object.assign(new Error("Please sign in again."), { status: 401 });
    if (!opts.allowGuest && decoded.firebase?.sign_in_provider === "anonymous") throw Object.assign(new Error("Guest accounts can't use this. Sign in with Google or email."), { status: 403 });
    return { uid: decoded.uid, ...admin };
  };
  const referralUser = (req: express.Request) => requireUser(req);

  const referralError = (res: express.Response, e: any) => {
    const status = e?.status || 500;
    if (status === 500) console.error("[REFERRAL]", e);
    res.status(status).json({ error: status === 500 ? "Something went wrong. Please try again." : e.message });
  };

  const referralIsNewAccount = (joined: any) => {
    const ms = joined?.toMillis ? joined.toMillis() : 0;
    return !!ms && Date.now() - ms < REFERRAL_NEW_ACCOUNT_DAYS * 86400000;
  };

  /** Finds (or creates) the caller's code and reports their referral state. */
  app.post("/api/referral/me", async (req, res) => {
    try {
      if (!REFERRALS_ENABLED) return res.json({ enabled: false });
      const { uid, db } = await referralUser(req);
      const codes = db.collection("play_referral_codes");
      let codeSnap: any = (await codes.where("uid", "==", uid).limit(1).get()).docs[0];
      for (let i = 0; i < 6 && !codeSnap; i++) {
        let code = "";
        for (let j = 0; j < 6; j++) code += REFERRAL_CODE_CHARS[crypto.randomInt(REFERRAL_CODE_CHARS.length)];
        try {
          await codes.doc(code).create({ uid, createdAt: new Date(), invited: 0, rewarded: 0 });
          codeSnap = await codes.doc(code).get();
        } catch { /* code taken, try another */ }
      }
      if (!codeSnap) throw new Error("Could not create a referral code");
      const c = codeSnap.data() || {};
      const mine = await db.collection("play_referrals").doc(uid).get();
      const userSnap = await db.collection("play_users").doc(uid).get();
      res.json({
        enabled: true,
        code: codeSnap.id,
        rewardType: "badges",
        invited: c.invited || 0,
        rewarded: c.rewarded || 0,
        referral: mine.exists ? { status: mine.get("status") } : null,
        canEnterCode: !mine.exists && referralIsNewAccount(userSnap.get("joinedAt")),
      });
    } catch (e) { referralError(res, e); }
  });

  /** The new friend enters a code. Nothing is paid yet - see /api/referral/complete. */
  app.post("/api/referral/claim", async (req, res) => {
    try {
      if (!REFERRALS_ENABLED) return res.status(403).json({ error: "Refer & Earn is not available yet." });
      const { uid, db } = await referralUser(req);
      const code = String(req.body?.code || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) return res.status(400).json({ error: "That code doesn't look right." });
      const codeRef = db.collection("play_referral_codes").doc(code);
      const refRef = db.collection("play_referrals").doc(uid);
      const userRef = db.collection("play_users").doc(uid);
      await db.runTransaction(async (t) => {
        const [codeSnap, refSnap, userSnap] = await Promise.all([t.get(codeRef), t.get(refRef), t.get(userRef)]);
        const fail = (msg: string) => { throw Object.assign(new Error(msg), { status: 400 }); };
        if (!codeSnap.exists) fail("No one has that code. Check it and try again.");
        if (codeSnap.get("uid") === uid) fail("You can't use your own code.");
        if (refSnap.exists) fail("You've already used a referral code.");
        if (!userSnap.exists) fail("Play once first so your account is set up, then try again.");
        if (!referralIsNewAccount(userSnap.get("joinedAt"))) fail(`Codes can only be used in the first ${REFERRAL_NEW_ACCOUNT_DAYS} days after joining.`);
        t.create(refRef, { referrerUid: codeSnap.get("uid"), code, status: "pending", claimedAt: new Date() });
        t.update(codeRef, { invited: (codeSnap.get("invited") || 0) + 1 });
      });
      res.json({ ok: true, status: "pending" });
    } catch (e) { referralError(res, e); }
  });

  /** Counts the referral once the friend has done a real activity (badges only). Safe to call any number of times. */
  app.post("/api/referral/complete", async (req, res) => {
    try {
      if (!REFERRALS_ENABLED) return res.json({ rewarded: false });
      const { uid, db } = await referralUser(req);
      const refRef = db.collection("play_referrals").doc(uid);
      const pre = await refRef.get();
      if (!pre.exists || pre.get("status") !== "pending") return res.json({ rewarded: false, status: pre.exists ? pre.get("status") : null });

      const quiz = await db.collection("play_attempts").where("userId", "==", uid).limit(1).get();
      let active = !quiz.empty;
      if (!active) {
        const acts = await db.collection("play_activities").where("userId", "==", uid).limit(30).get();
        active = acts.docs.some((d) => (d.get("points") || 0) > 0 && !String(d.get("type") || "").startsWith("referral"));
      }
      if (!active) return res.json({ rewarded: false, status: "pending", needsActivity: true });

      const result = await db.runTransaction(async (t) => {
        const refSnap = await t.get(refRef);
        if (!refSnap.exists || refSnap.get("status") !== "pending") return { rewarded: false };
        const referrerUid = refSnap.get("referrerUid") as string;
        const codeRef = db.collection("play_referral_codes").doc(refSnap.get("code"));
        const referrerRef = db.collection("play_users").doc(referrerUid);
        const [codeSnap, referrerSnap] = await Promise.all([t.get(codeRef), t.get(referrerRef)]);
        const countsForReferrer = referrerSnap.exists;
        const friends = (codeSnap.get("rewarded") || 0) + (countsForReferrer ? 1 : 0);
        const now = new Date();
        // No XP: the friend gets the "Invited Player" badge, the referrer moves towards their next referral badge.
        t.create(db.collection("play_activities").doc(), { userId: uid, type: "referral_badge", title: "Invited Player badge", description: "You joined ChessMed with a friend's code.", points: 0, timestamp: now });
        if (countsForReferrer) {
          t.create(db.collection("play_activities").doc(), { userId: referrerUid, type: "referral_badge", title: "A friend joined with your code", description: `${friends} friend${friends === 1 ? "" : "s"} joined with your code.`, points: 0, timestamp: now });
          t.update(codeRef, { rewarded: friends });
        }
        t.update(refRef, { status: "rewarded", rewardedAt: now, referrerCounted: countsForReferrer });
        return { rewarded: true, badge: "ref_joined" };
      });
      res.json({ ...result, status: result.rewarded ? "rewarded" : "pending" });
    } catch (e) { referralError(res, e); }
  });

  // ===== XP Titles: virtual titles earned with XP (no real-world prizes). Keep in sync with src/components/TitleBadge.tsx =====
  // ---------------------------------------------------------------------------
// Daily Champion: the #1 XP earner of each IST day gets the virtual "daily_champion" badge.
// Runs lazily (on incoming requests, at most every 5 minutes) and on a timer. The
// daily_champions/{YYYY-MM-DD} doc makes sure each day is awarded only once.
// ---------------------------------------------------------------------------
const istDateStr = (offsetDays = 0) =>
  new Date(Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400 * 1000).toISOString().slice(0, 10);
let lastChampionCheck = 0;
let championRunning = false;
const FAKE_ID_PREFIXES = ["mock_", "seed_", "dummy_", "fake_", "legend", "reg_player-", "lead_player-"];

async function awardDailyChampion(): Promise<void> {
  if (championRunning) return;
  championRunning = true;
  try {
    const day = istDateStr(-1); // the IST day that just ended
    const { db, auth, FieldValue } = await referralAdmin();
    const guardRef = db.collection("daily_champions").doc(day);
    if ((await guardRef.get()).exists) return;

    // Players whose last XP day is "yesterday" still hold yesterday's dailyXpEarned.
    const snap = await db.collection("play_users").where("lastXpDate", "==", day).get();
    const candidates = snap.docs
      .map(d => ({ id: d.id, xp: Number(d.get("dailyXpEarned")) || 0 }))
      .filter(c => c.xp > 0 && !FAKE_ID_PREFIXES.some(p => c.id.toLowerCase().startsWith(p)))
      .sort((a, b) => b.xp - a.xp);

    let winner: { id: string; xp: number } | null = null;
    for (const c of candidates) {
      try {
        const u = await auth.getUser(c.id);
        if (u.disabled || u.providerData.length === 0) continue; // guests / anonymous accounts
        winner = c;
        break;
      } catch { /* not a real signed-up player (e.g. a mock legend) */ }
    }
    // On a tie for first place we can't tell who got there first, so nobody gets the badge.
    const tie = !!winner && candidates.some(c => c.id !== winner!.id && c.xp === winner!.xp);

    try {
      await guardRef.create({
        uid: winner && !tie ? winner.id : null,
        xp: winner ? winner.xp : 0,
        tie,
        awardedAt: FieldValue.serverTimestamp(),
      });
    } catch { return; } // another instance already handled this day

    if (winner && !tie) {
      await db.collection("play_users").doc(winner.id).update({
        badges: FieldValue.arrayUnion("daily_champion"),
        dailyChampionCount: FieldValue.increment(1),
        lastDailyChampionDate: day,
      });
      console.log("[daily-champion]", day, winner.id, winner.xp);
    }
  } catch (e: any) {
    console.error("[daily-champion] failed:", e?.message || e);
  } finally {
    championRunning = false;
  }
}

// ---------------------------------------------------------------------------
// Push notifications (Android app only). The app saves each player's device token on
// play_users/{uid}.fcmToken. Players get at most one reminder a day (play_users.lastPushDate, IST),
// and never at night: champion news goes out 8:00-11:00 IST, reminders 18:30-21:30 IST.
// Each job runs once per day, guarded by a push_jobs/{job}-{YYYY-MM-DD} doc.
// ---------------------------------------------------------------------------
const istMinutes = () => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

async function sendPushToUser(uid: string, token: string, title: string, body: string, route: string): Promise<boolean> {
  if (typeof token !== "string" || token.length < 20) return false; // no device token saved for this player
  try {
    const { db, FieldValue } = await referralAdmin(); // also makes sure the Admin app is initialised
    const { getMessaging } = await import("firebase-admin/messaging");
    await getMessaging().send({
      token,
      notification: { title, body },
      data: { route },
      android: { priority: "high", notification: { channelId: "default" } },
    });
    await db.collection("play_users").doc(uid).update({ lastPushDate: istDateStr(0) }).catch(() => {});
    return true;
  } catch (e: any) {
    const code = e?.errorInfo?.code || e?.code || "";
    if (/registration-token-not-registered|invalid-registration-token/.test(code)) {
      // The app was uninstalled or the token expired: forget it so we stop trying.
      try {
        const { db, FieldValue } = await referralAdmin();
        await db.collection("play_users").doc(uid).update({ fcmToken: FieldValue.delete() });
      } catch {}
    }
    console.warn("[push] failed", uid, code || e?.message);
    return false;
  }
}

/** Claims today's run of a job. Returns false if it already ran (on this or another server instance). */
async function claimPushJob(job: string): Promise<boolean> {
  const { db, FieldValue } = await referralAdmin();
  try {
    await db.collection("push_jobs").doc(job + "-" + istDateStr(0)).create({ startedAt: FieldValue.serverTimestamp() });
    return true;
  } catch {
    return false;
  }
}

/** Morning: tell yesterday's Daily Champion they won. */
async function sendChampionPush(): Promise<void> {
  const mins = istMinutes();
  if (mins < 8 * 60 || mins > 11 * 60) return;
  const { db } = await referralAdmin();
  const champ = await db.collection("daily_champions").doc(istDateStr(-1)).get();
  if (!champ.exists || !champ.get("uid") || champ.get("notified")) return;
  if (!(await claimPushJob("champion"))) return;
  const uid = String(champ.get("uid"));
  const user = await db.collection("play_users").doc(uid).get();
  const token = user.get("fcmToken");
  if (token) {
    await sendPushToUser(uid, token, "🏆 You're the Daily Champion!",
      "You earned the most XP yesterday. Your Daily Champion badge is on your profile.", "/me");
  }
  await champ.ref.update({ notified: true }).catch(() => {});
}

/** Evening: one friendly reminder for players who haven't played today (streak, close-to-title, or a daily nudge). */
async function sendEveningReminders(): Promise<void> {
  const mins = istMinutes();
  if (mins < 18 * 60 + 30 || mins > 21 * 60 + 30) return;
  if (!(await claimPushJob("evening"))) return;
  const { db } = await referralAdmin();
  const today = istDateStr(0);
  const yesterday = istDateStr(-1);
  const isSunday = new Date(Date.now() + 5.5 * 3600 * 1000).getUTCDay() === 0;
  const daysSince = (d: any) => {
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return 9999;
    return Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
  };
  const NUDGES = [
    { title: "🧩 Today's puzzle is waiting!", body: "Solve one puzzle and earn XP today.", route: "/play-zone/puzzles" },
    { title: "♞ Ready for a quick game?", body: "Play a friendly animal bot and earn XP.", route: "/play" },
    { title: "⭐ Climb the leaderboard!", body: "A few minutes of chess today can move you up the ranks.", route: "/play-zone/leaderboard" },
  ];
  const nudge = NUDGES[Number(today.slice(-2)) % NUDGES.length];

  // Only players whose app saved a real device token (field may be missing or empty on most accounts).
  const snap = await db.collection("play_users").where("fcmToken", "!=", "").get();
  let withToken = 0, sent = 0, skipped = 0;
  for (const d of snap.docs) {
    const token = d.get("fcmToken");
    if (typeof token !== "string" || token.length < 20) continue;
    withToken++;
    const id = d.id.toLowerCase();
    if (FAKE_ID_PREFIXES.some(p => id.startsWith(p))) continue;
    const lastXpDate = d.get("lastXpDate");
    if (d.get("lastPushDate") === today || lastXpDate === today) { skipped++; continue; } // max one a day; already played
    const streak = Number(d.get("streak")) || 0;

    // 1) Active streak that ends tonight if they don't play
    if (lastXpDate === yesterday && streak >= 2) {
      if (await sendPushToUser(d.id, token, "🔥 Keep your " + streak + "-day streak!",
        "Solve one puzzle today to keep your streak going.", "/play-zone/puzzles")) sent++;
      continue;
    }

    // 2) Close to the next title (within 15% of its XP), once per title
    const owned: string[] = Array.isArray(d.get("ownedTitles")) ? d.get("ownedTitles") : [];
    const xp = Number(d.get("points")) || 0;
    const next = Object.entries(XP_TITLES).sort((x, y) => x[1].rank - y[1].rank).find(([tid]) => !owned.includes(tid));
    if (next) {
      const [tid, t] = next;
      const gap = t.cost - xp;
      if (gap > 0 && gap <= t.cost * 0.15 && d.get("titleNudgeFor") !== tid) {
        if (await sendPushToUser(d.id, token, "⭐ " + gap.toLocaleString("en-IN") + " XP to " + t.label + "!",
          "You're close to the " + t.name + " title. Play a game to get there.", "/rewards")) {
          sent++;
          await d.ref.update({ titleNudgeFor: tid }).catch(() => {});
        }
        continue;
      }
    }

    // 3) Daily nudge: players active in the last 14 days get one each evening;
    //    quieter players only on Sundays, so we never spam.
    if (daysSince(lastXpDate) <= 14 || isSunday) {
      if (await sendPushToUser(d.id, token, nudge.title, nudge.body, nudge.route)) sent++;
    }
  }
  console.log("[push] evening reminders sent:", sent, "players with app notifications:", withToken, "already played/notified today:", skipped);
}

let dailyJobsRunning = false;
async function runDailyJobs(): Promise<void> {
  if (dailyJobsRunning) return;
  dailyJobsRunning = true;
  try {
    await awardDailyChampion();
    await sendChampionPush();
    await sendEveningReminders();
  } catch (e: any) {
    console.error("[daily-jobs] failed:", e?.message || e);
  } finally {
    dailyJobsRunning = false;
  }
}

app.use((_req, _res, next) => {
  if (Date.now() - lastChampionCheck > 5 * 60 * 1000) {
    lastChampionCheck = Date.now();
    runDailyJobs();
  }
  next();
});
setInterval(() => { lastChampionCheck = Date.now(); runDailyJobs(); }, 10 * 60 * 1000);

// ---------------------------------------------------------------------------
// Public player profiles (privacy). play_users holds private details (email, phone, age, address, push
// token) and only the player and the admin can read it. Leaderboards, Ranks and the Hall of Fame read
// play_public/{uid}: a copy of the safe fields below, kept in sync here by a live listener (Admin SDK).
// ---------------------------------------------------------------------------
const PUBLIC_PROFILE_FIELDS = [
  "uid", "username", "fullName", "photoURL", "points", "rating", "peakRating", "monthlyRating", "monthlyPeakRating",
  "tournamentRating", "tournamentPeakRating", "wins", "losses", "draws", "gamesPlayed", "streak", "badges", "title",
  "ownedTitles", "dailyXpEarned", "lastXpDate", "quizzesPlayed", "correctAnswers", "joinedAt", "lastQuizAttempt",
  "dailyChampionCount", "lastDailyChampionDate", "completedSuperstars", "streakFreezeDays",
];
const publicProfile = (id: string, d: any) => {
  const o: any = { uid: d?.uid || id };
  for (const k of PUBLIC_PROFILE_FIELDS) if (d && d[k] !== undefined && k !== "uid") o[k] = d[k];
  return o;
};
const stableJson = (v: any): string => {
  if (v && typeof v === "object" && typeof v.toMillis === "function") return "T" + v.toMillis();
  if (Array.isArray(v)) return "[" + v.map(stableJson).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stableJson(v[k])).join(",") + "}";
  return JSON.stringify(v);
};
let publicMirrorOn = false;
async function startPublicProfileMirror(): Promise<void> {
  if (publicMirrorOn) return;
  publicMirrorOn = true;
  try {
    const { db } = await referralAdmin();
    const known = new Map<string, string>();
    (await db.collection("play_public").get()).forEach((d: any) => known.set(d.id, stableJson(d.data())));
    let first = true;
    db.collection("play_users").onSnapshot(async (snap: any) => {
      const writes: Array<[string, any | null]> = [];
      for (const ch of snap.docChanges()) {
        const id = ch.doc.id;
        if (ch.type === "removed") { if (known.has(id)) writes.push([id, null]); continue; }
        const v = publicProfile(id, ch.doc.data());
        if (known.get(id) !== stableJson(v)) writes.push([id, v]);
      }
      if (first) { // copies of deleted accounts
        const live = new Set(snap.docs.map((d: any) => d.id));
        for (const id of known.keys()) if (!live.has(id)) writes.push([id, null]);
        first = false;
      }
      for (let i = 0; i < writes.length; i += 400) {
        const batch = db.batch();
        for (const [id, v] of writes.slice(i, i + 400)) {
          const ref = db.collection("play_public").doc(id);
          if (v) batch.set(ref, v); else batch.delete(ref);
        }
        try {
          await batch.commit();
          for (const [id, v] of writes.slice(i, i + 400)) { if (v) known.set(id, stableJson(v)); else known.delete(id); }
        } catch (e: any) { console.error("[public-profiles] write failed:", e?.message || e); }
      }
      if (writes.length) console.log("[public-profiles] synced", writes.length);
    }, (e: any) => {
      console.error("[public-profiles] listener stopped:", e?.message || e);
      publicMirrorOn = false;
      setTimeout(() => startPublicProfileMirror(), 60 * 1000);
    });
  } catch (e: any) {
    console.error("[public-profiles] could not start:", e?.message || e);
    publicMirrorOn = false;
    setTimeout(() => startPublicProfileMirror(), 5 * 60 * 1000);
  }
}
startPublicProfileMirror();
app.use((_req, _res, next) => { if (!publicMirrorOn) startPublicProfileMirror(); next(); });

// ---------------------------------------------------------------------------
// In-app messages (promotions / announcements) for the app and the website.
// Stored in Firestore "app_messages" by the server only (Admin SDK), managed from the
// admin panel, shown by <AppMessagePopup />. Public read goes through GET /api/app-messages.
// ---------------------------------------------------------------------------
const APP_MESSAGE_ADMINS = ["ganeshtated431@gmail.com"];
const requireMessageAdmin = async (req: express.Request) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!m) throw Object.assign(new Error("Please sign in."), { status: 401 });
  const admin = await referralAdmin();
  const decoded: any = await admin.auth.verifyIdToken(m[1]).catch(() => null);
  if (!decoded) throw Object.assign(new Error("Please sign in again."), { status: 401 });
  const email = String(decoded.email || "").toLowerCase();
  if (!APP_MESSAGE_ADMINS.includes(email) || decoded.email_verified === false) {
    throw Object.assign(new Error("Only the ChessMed admin can manage messages."), { status: 403 });
  }
  return admin;
};
const cleanText = (v: any, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
const isDay = (v: any) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const toPublicMessage = (id: string, d: any) => ({
  id,
  title: d.title || "",
  body: d.body || "",
  image: d.image || "",
  buttonText: d.buttonText || "",
  buttonLink: d.buttonLink || "",
});

app.get("/api/app-messages", async (req, res) => {
  try {
    const platform = req.query.platform === "app" ? "app" : "web";
    const { db } = await referralAdmin();
    const snap = await db.collection("app_messages").where("active", "==", true).get();
    const day = todayIst();
    const list = snap.docs
      .map(d => ({ id: d.id, data: d.data() as any }))
      .filter(({ data }) => Array.isArray(data.platforms) && data.platforms.includes(platform)
        && isDay(data.startAt) && isDay(data.endAt) && data.startAt <= day && day <= data.endAt)
      .sort((a, b) => (Number(b.data.priority) || 0) - (Number(a.data.priority) || 0)
        || String(b.data.updatedAt || "").localeCompare(String(a.data.updatedAt || "")))
      .slice(0, 5)
      .map(({ id, data }) => toPublicMessage(id, data));
    res.set("Cache-Control", "public, max-age=60");
    res.json({ messages: list });
  } catch (e: any) {
    console.error("[app-messages]", e?.message || e);
    res.json({ messages: [] });
  }
});

app.get("/api/admin/app-messages", async (req, res) => {
  try {
    const { db } = await requireMessageAdmin(req);
    const snap = await db.collection("app_messages").get();
    const messages = snap.docs
      .map(d => ({ id: d.id, ...(d.data() as any) }))
      .sort((a: any, b: any) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    res.set("Cache-Control", "no-store");
    res.json({ messages });
  } catch (e: any) {
    res.status(e?.status || 500).json({ error: e?.status ? e.message : "Something went wrong." });
  }
});

app.post("/api/admin/app-messages", async (req, res) => {
  try {
    const { db } = await requireMessageAdmin(req);
    const b = req.body || {};
    const image = String(b.image || "");
    if (image && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) && !/^https:\/\/[^\s"'<>]+$/.test(image)) {
      return res.status(400).json({ error: "The image must be an uploaded picture or an https:// link." });
    }
    if (image.length > 900000) return res.status(400).json({ error: "The image is too large. Please use a smaller one." });
    const buttonLink = cleanText(b.buttonLink, 300);
    if (buttonLink && !/^\/[A-Za-z0-9\-._~/?#=&%]*$/.test(buttonLink) && !/^https:\/\/[^\s"'<>]+$/.test(buttonLink)) {
      return res.status(400).json({ error: "The button link must start with / (a ChessMed page) or https://" });
    }
    const platforms = (Array.isArray(b.platforms) ? b.platforms : []).filter((p: any) => p === "app" || p === "web");
    if (!platforms.length) return res.status(400).json({ error: "Choose where it shows: App, Website or both." });
    if (!isDay(b.startAt) || !isDay(b.endAt) || b.endAt < b.startAt) return res.status(400).json({ error: "Please choose valid start and end dates." });
    const title = cleanText(b.title, 80);
    if (!title && !image) return res.status(400).json({ error: "Add a title or an image." });
    const record = {
      title,
      body: cleanText(b.body, 300),
      image,
      buttonText: cleanText(b.buttonText, 30),
      buttonLink,
      startAt: b.startAt,
      endAt: b.endAt,
      platforms,
      active: b.active !== false,
      priority: Math.max(-10, Math.min(10, Number(b.priority) || 0)),
      updatedAt: new Date().toISOString(),
    };
    const id = typeof b.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(b.id) ? b.id : "";
    if (id) {
      await db.collection("app_messages").doc(id).set(record, { merge: true });
      return res.json({ ok: true, id });
    }
    const ref = await db.collection("app_messages").add({ ...record, createdAt: record.updatedAt });
    res.json({ ok: true, id: ref.id });
  } catch (e: any) {
    console.error("[app-messages] save", e?.message || e);
    res.status(e?.status || 500).json({ error: e?.status ? e.message : "Something went wrong." });
  }
});

app.delete("/api/admin/app-messages/:id", async (req, res) => {
  try {
    const { db } = await requireMessageAdmin(req);
    const id = String(req.params.id || "");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return res.status(400).json({ error: "Invalid message." });
    await db.collection("app_messages").doc(id).delete();
    res.json({ ok: true });
  } catch (e: any) {
    res.status(e?.status || 500).json({ error: e?.status ? e.message : "Something went wrong." });
  }
});

const XP_TITLES: Record<string, { label: string; name: string; cost: number; rank: number }> = {
    cm: { label: "CM", name: "Cookie Master", cost: 5000, rank: 1 },
    fm: { label: "FM", name: "Fun Master", cost: 15000, rank: 2 },
    im: { label: "IM", name: "International Master", cost: 25000, rank: 3 },
    gm: { label: "GM", name: "Grandmaster", cost: 50000, rank: 4 },
    sgm: { label: "Super GM", name: "Super Grandmaster", cost: 100000, rank: 5 },
  };

  /** Uses the player's XP to earn a title. Only the server writes title / ownedTitles. */
  app.post("/api/titles/claim", async (req, res) => {
    try {
      const { uid, db } = await requireUser(req);
      const id = String(req.body?.title || "").trim().toLowerCase();
      const def = XP_TITLES[id];
      if (!def) return res.status(400).json({ error: "That title doesn't exist." });
      const ref = db.collection("play_users").doc(uid);
      const fail = (msg: string) => { throw Object.assign(new Error(msg), { status: 400 }); };
      const result = await db.runTransaction(async (t) => {
        const snap = await t.get(ref);
        if (!snap.exists) fail("Play once first so your profile is set up, then try again.");
        const owned: string[] = Array.isArray(snap.get("ownedTitles")) ? snap.get("ownedTitles") : [];
        if (owned.includes(id)) fail("You've already earned the " + def.name + " title.");
        const xp = Number(snap.get("points") || 0);
        if (xp < def.cost) fail("You need " + def.cost.toLocaleString("en-IN") + " XP to earn " + def.name + ". Keep playing!");
        const newOwned = [...owned, id];
        const best = newOwned.reduce((a, b) => ((XP_TITLES[b]?.rank || 0) > (XP_TITLES[a]?.rank || 0) ? b : a), newOwned[0]);
        const newXp = xp - def.cost;
        t.update(ref, { points: newXp, ownedTitles: newOwned, title: best });
        t.create(db.collection("play_activities").doc(), {
          userId: uid, type: "title_earned", title: def.name + " title earned",
          description: "Used " + def.cost.toLocaleString("en-IN") + " XP to earn " + def.label + ".", points: 0, timestamp: new Date(),
        });
        return { title: best, xp: newXp, ownedTitles: newOwned };
      });
      res.json({ ok: true, ...result });
    } catch (e) { referralError(res, e); }
  });
  // ===== End XP Titles =====

  // API Route: Create Lichess Tournament (Automated Arena)
  app.post("/api/lichess/create-tournament", async (req, res) => {
    try {
      const { name, clockTime, clockIncrement, minutes, variant, rated } = req.body;

      if (!name || clockTime === undefined || clockIncrement === undefined || !minutes) {
        return res.status(400).json({ error: "Missing required parameters: name, clockTime, clockIncrement, and minutes are mandatory." });
      }

      const token = process.env.LICHESS_API_TOKEN;
      if (!token) {
        return res.status(500).json({ error: "Lichess API Token is not configured on the server. Please set LICHESS_API_TOKEN." });
      }

      console.log(`[LICHESS API] Creating tournament: "${name}" (${clockTime}+${clockIncrement}, duration ${minutes}m)`);

      // Call Lichess API using URLSearchParams
      const params = new URLSearchParams();
      params.append("name", name);
      params.append("clockTime", clockTime.toString());
      params.append("clockIncrement", clockIncrement.toString());
      params.append("minutes", minutes.toString());
      if (variant) {
        params.append("variant", variant);
      }
      if (rated !== undefined) {
        params.append("rated", rated.toString());
      }

      const lichessResponse = await fetch("https://lichess.org/api/tournament", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      if (!lichessResponse.ok) {
        const errText = await lichessResponse.text();
        console.error("[LICHESS SERVICE ERROR]", errText);
        return res.status(lichessResponse.status).json({ error: `Lichess API returned error: ${errText}` });
      }

      const data = await lichessResponse.json();
      const tournamentId = data.id;
      const tournamentUrl = `https://lichess.org/tournament/${tournamentId}`;

      console.log(`[LICHESS SUCCESS] Created tournament ${tournamentId} at ${tournamentUrl}`);

      // Store tournament data in Firestore using Client-Side SDK dynamically on Server to ensure compatibility
      const fs = await import("fs");
      const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(firebaseConfigPath)) {
        const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));
        
        const { initializeApp: initFirebaseApp } = await import("firebase/app");
        const { getFirestore: initFirestore, doc: firestoreDoc, setDoc: firestoreSetDoc, serverTimestamp: firestoreServerTimestamp } = await import("firebase/firestore");

        const firebaseApp = initFirebaseApp(firebaseConfig);
        const db = initFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

        // Record a standard PlayZone listable Arena with Lichess metadata
        const playTournamentRef = firestoreDoc(db, "play_tournaments", tournamentId);
        const newTournamentRecord = {
          id: tournamentId,
          title: name,
          description: `Live Lichess Automated Arena: ${name}. Clock: ${clockTime} min + ${clockIncrement}s, Variant: ${variant || "standard"}. Rated: ${rated || false}.`,
          durationMinutes: parseInt(minutes),
          secondsPerPlayer: parseFloat(clockTime) * 60,
          incrementSeconds: parseInt(clockIncrement),
          status: "active",
          createdAt: firestoreServerTimestamp(),
          createdBy: "SYSTEM_LICHESS_BOT",
          isLichess: true,
          lichessId: tournamentId,
          lichessUrl: tournamentUrl,
          players: {}
        };

        await firestoreSetDoc(playTournamentRef, newTournamentRecord);
        console.log(`[FIRESTORE SUCCESS] Saved Lichess tournament ${tournamentId} in Firestore`);
      } else {
        console.warn("[FIRESTORE WARNING] Firebase config file not found, skipping storage");
      }

      return res.json({
        success: true,
        id: tournamentId,
        url: tournamentUrl,
        data
      });

    } catch (error: any) {
      console.error("[API LICHESS CREATE ERROR]", error);
      return res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // GET Lichess Tournament Details Proxy
  app.get("/api/lichess/tournament/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const token = process.env.LICHESS_API_TOKEN;
      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(`https://lichess.org/api/tournament/${id}`, { headers });
      if (!response.ok) {
        const text = await response.text();
        return res.status(response.status).json({ error: text || "Tournament not found" });
      }

      const data = await response.json();
      return res.json(data);
    } catch (error: any) {
      console.error("[PROXY GET TOR ERROR]", error);
      return res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // GET Lichess Tournament Standings / Results NDJSON Proxy
  app.get("/api/lichess/tournament/:id/results", async (req, res) => {
    try {
      const { id } = req.params;
      const token = process.env.LICHESS_API_TOKEN;
      const headers: Record<string, string> = {
        "Accept": "application/x-ndjson"
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(`https://lichess.org/api/tournament/${id}/results`, { headers });
      if (!response.ok) {
        const text = await response.text();
        return res.status(response.status).json({ error: text || "Results not found" });
      }

      const text = await response.text();
      const results: any[] = [];
      const lines = text.split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          try {
            results.push(JSON.parse(trimmed));
          } catch (e) {
            // Ignore trailing parse or empty chunks
          }
        }
      }

      return res.json(results);
    } catch (error: any) {
      console.error("[PROXY GET STANDINGS ERROR]", error);
      return res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // GET Lichess Tournament Games NDJSON Proxy
  app.get("/api/lichess/tournament/:id/games", async (req, res) => {
    try {
      const { id } = req.params;
      const { max } = req.query;
      const maxGames = max ? parseInt(max as string, 10) : 30;
      
      const token = process.env.LICHESS_API_TOKEN;
      const headers: Record<string, string> = {
        "Accept": "application/x-ndjson"
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      // Add max and clocks info. Clocks is extremely helpful to track remaining player times or elapsed states.
      const response = await fetch(`https://lichess.org/api/tournament/${id}/games?max=${maxGames}&clocks=true`, { headers });
      if (!response.ok) {
        const text = await response.text();
        return res.status(response.status).json({ error: text || "Games not found for this tournament" });
      }

      const text = await response.text();
      const games: any[] = [];
      const lines = text.split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          try {
            games.push(JSON.parse(trimmed));
          } catch (e) {
            // Ignore trailing/partial parse errors
          }
        }
      }

      return res.json(games);
    } catch (error: any) {
      console.error("[PROXY GET GAMES ERROR]", error);
      return res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // API Route: Detect client country from IP headers or IP lookup
  app.get("/api/detect-country", async (req, res) => {
    try {
      // 1. Check Cloud / Reverse Proxy headers
      const cfCountry = req.headers["cf-ipcountry"] || req.headers["x-country-code"];
      if (cfCountry && typeof cfCountry === "string" && cfCountry.length === 2) {
        const countryCode = cfCountry.toUpperCase();
        return res.json({ country: countryCode, isIndia: countryCode === "IN" });
      }

      // 2. Extract Client IP
      const forwardedFor = (req.headers["x-forwarded-for"] as string) || "";
      const clientIp = forwardedFor.split(",")[0].trim() || req.socket.remoteAddress || "";

      // If local / private IP, return default indicator
      if (!clientIp || clientIp === "127.0.0.1" || clientIp === "::1" || clientIp.startsWith("192.168.") || clientIp.startsWith("10.")) {
        return res.json({ country: "LOCAL", isIndia: true, local: true });
      }

      // 3. Fallback GeoIP lookup
      const geoRes = await fetch(`https://ipapi.co/${clientIp}/json/`, { signal: AbortSignal.timeout(2000) });
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const country = (geoData.country_code || geoData.country || "").toUpperCase();
        return res.json({ country, isIndia: country === "IN" });
      }
      return res.json({ country: "UNKNOWN", isIndia: true });
    } catch (err: any) {
      return res.json({ country: "FALLBACK", isIndia: true });
    }
  });

  // API Route: Create Razorpay Order for Tournament Registration (₹199 / $9.99 USD)
  app.post("/api/create-order", async (req, res) => {
    try {
      const { amount, currency = "INR", receipt, notes } = req.body || {};
      const orderCurrency = String(currency).toUpperCase() === "USD" ? "USD" : "INR";
      // ₹199 = 19900 paise, $9.99 = 999 cents
      const defaultAmount = orderCurrency === "USD" ? 9.99 : 199;
      const orderAmount = amount ? Math.round(Number(amount) * 100) : Math.round(defaultAmount * 100);

      const rp = initRazorpay();
      if (rp) {
        try {
          const order = await rp.orders.create({
            amount: orderAmount,
            currency: orderCurrency,
            receipt: receipt || `trn_${Date.now()}`.substring(0, 40),
            notes: notes || {}
          });
          return res.json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: process.env.VITE_RAZORPAY_KEY_ID || "",
          });
        } catch (rpErr: any) {
          console.warn("Razorpay API order creation warning, using simulated fallback:", rpErr?.message || rpErr);
        }
      }

      // Graceful fallback for preview / testing
      const fallbackOrderId = `order_trn_${Date.now()}`;
      return res.json({
        orderId: fallbackOrderId,
        amount: orderAmount,
        currency: orderCurrency,
        keyId: process.env.VITE_RAZORPAY_KEY_ID || "rzp_test_placeholder",
        isDemo: true
      });
    } catch (error: any) {
      console.error("Order creation error:", error);
      res.status(500).json({ error: error.message || "Failed to create order" });
    }
  });

  // (XP top-up orders were removed: XP can no longer be bought. It is only earned by playing.)
  app.post("/api/create-xp-order", (_req, res) => {
    res.status(410).json({ error: "Buying XP is no longer available. Earn XP by playing puzzles and games!" });
  });

  // API Route: Create Razorpay Order for 15-Minute Puzzle Tournament Entry (₹99)
  app.post("/api/create-puzzle-tournament-order", async (req, res) => {
    try {
      const { studentName, email, phone } = req.body || {};
      const priceINR = 99;
      const amountInPaise = priceINR * 100;

      const rp = initRazorpay();
      if (rp) {
        try {
          const order = await rp.orders.create({
            amount: amountInPaise,
            currency: "INR",
            receipt: `pt_${Date.now()}`.substring(0, 40),
            notes: {
              studentName: studentName || "",
              email: email || "",
              phone: phone || "",
              type: "puzzle_tournament_entry"
            }
          });
          return res.json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: process.env.VITE_RAZORPAY_KEY_ID || "",
          });
        } catch (rpErr: any) {
          console.warn("Razorpay API order creation warning, using simulated fallback:", rpErr?.message || rpErr);
        }
      }

      // Graceful fallback for preview / testing
      const fallbackOrderId = `order_pt_${Date.now()}`;
      return res.json({
        orderId: fallbackOrderId,
        amount: amountInPaise,
        currency: "INR",
        keyId: process.env.VITE_RAZORPAY_KEY_ID || "rzp_test_placeholder",
        isDemo: true
      });
    } catch (error) {
      console.error("Puzzle tournament order creation error:", error);
      res.status(500).json({ error: "Failed to create puzzle tournament order" });
    }
  });

  // API Route: Check and trigger XP milestone emails (25K Gold Medal & 50K Trophy)
  app.post("/api/check-milestone-email", async (req, res) => {
  // Physical-prize milestone emails are switched off (24 Nov 2026): XP now earns virtual titles only.
  // Kept as a no-op so older app versions and cached pages get a harmless answer.
  return res.json({ success: true, sent: false, disabled: true });
    try {
      const { 
        userId, 
        points: bodyPoints, 
        email: bodyEmail, 
        fullName: bodyFullName, 
        notified25k: bodyNotified25k, 
        notified50k: bodyNotified50k, 
        lastMilestoneEmailSentAt: bodyLastMilestoneSent 
      } = req.body || {};

      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      let userProfile: Record<string, any> = {};
      let userRef: any = null;

      // 1. If profile info was provided directly in request body, use it
      if (bodyEmail && typeof bodyPoints === "number") {
        userProfile = {
          points: bodyPoints,
          email: bodyEmail,
          fullName: bodyFullName || "Challenger",
          notified25k: !!bodyNotified25k,
          notified50k: !!bodyNotified50k,
          lastMilestoneEmailSentAt: bodyLastMilestoneSent
        };
      } else {
        // 2. Otherwise safely fetch via Firestore REST API or Admin SDK
        try {
          const fs = await import("fs");
          const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
          
          if (fs.existsSync(firebaseConfigPath)) {
            const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));
            
            // Try REST API using client key and optional auth Bearer token
            const restUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/play_users/${userId}?key=${firebaseConfig.apiKey}`;
            const restHeaders: Record<string, string> = {};
            const authHeader = req.headers.authorization;
            if (authHeader && authHeader.startsWith("Bearer ")) {
              restHeaders["Authorization"] = authHeader;
            }

            const restResp = await fetch(restUrl, { headers: restHeaders });
            if (restResp.ok) {
              const docData = await restResp.json();
              const fields = docData.fields || {};
              userProfile = {
                points: Number(fields.points?.integerValue || fields.points?.doubleValue || 0),
                email: fields.email?.stringValue || "",
                fullName: fields.fullName?.stringValue || fields.username?.stringValue || "Challenger",
                notified25k: !!fields.notified25k?.booleanValue,
                notified50k: !!fields.notified50k?.booleanValue,
                lastMilestoneEmailSentAt: fields.lastMilestoneEmailSentAt?.integerValue || fields.lastMilestoneEmailSentAt?.stringValue
              };
            } else {
              // Try Admin SDK inside protected block
              try {
                const { getApps, initializeApp } = await import("firebase-admin/app");
                const { getFirestore } = await import("firebase-admin/firestore");

                if (getApps().length === 0) {
                  initializeApp({
                    projectId: firebaseConfig.projectId
                  });
                }

                const db = getFirestore(firebaseConfig.firestoreDatabaseId);
                userRef = db.collection("play_users").doc(userId);
                const userSnap = await userRef.get();
                if (userSnap.exists) {
                  userProfile = userSnap.data() || {};
                }
              } catch {
                // Admin SDK credentials not provisioned in preview container
              }
            }
          }
        } catch (fetchErr: any) {
          console.warn("[MILESTONE CHECK] Notice during profile lookup:", fetchErr?.message || fetchErr);
        }
      }

      const points = typeof userProfile.points === "number" ? userProfile.points : 0;
      const email = userProfile.email;
      const name = userProfile.fullName || userProfile.username || "Challenger";
      const host = req.headers.host || "academy.chessmed.com";

      if (!email) {
        return res.json({ success: false, reason: "User profile or email not found in database." });
      }

      // First check if already notified for qualifying milestones
      if (points >= 50000 && userProfile.notified50k) {
        return res.json({ success: false, reason: "User has already been notified for the 50K trophy milestone." });
      }
      if (points >= 25000 && points < 50000 && userProfile.notified25k) {
        return res.json({ success: false, reason: "User has already been notified for the 25K medal milestone." });
      }
      if (points < 25000) {
        return res.json({ success: false, reason: "XP milestone threshold not reached." });
      }

      // Check 15-day email frequency rate limit for milestone emails
      const lastMilestoneEmailSentAt = userProfile.lastMilestoneEmailSentAt;
      let lastSentMs = 0;
      if (lastMilestoneEmailSentAt) {
        if (typeof lastMilestoneEmailSentAt === "number") {
          lastSentMs = lastMilestoneEmailSentAt;
        } else if (typeof lastMilestoneEmailSentAt === "string") {
          lastSentMs = new Date(lastMilestoneEmailSentAt).getTime();
        } else if (lastMilestoneEmailSentAt && typeof lastMilestoneEmailSentAt.toMillis === "function") {
          lastSentMs = lastMilestoneEmailSentAt.toMillis();
        } else if (lastMilestoneEmailSentAt && typeof lastMilestoneEmailSentAt.seconds === "number") {
          lastSentMs = lastMilestoneEmailSentAt.seconds * 1000;
        }
      }

      const fifteenDaysInMs = 15 * 24 * 60 * 60 * 1000; // 15 days rate limit
      const msSinceLastEmail = Date.now() - lastSentMs;

      if (lastSentMs > 0 && msSinceLastEmail < fifteenDaysInMs) {
        const daysLeft = Math.ceil((fifteenDaysInMs - msSinceLastEmail) / (24 * 60 * 60 * 1000));
        console.log(`[MILESTONE RATE-LIMITED] Email to ${email} was skipped. Last email sent at ${new Date(lastSentMs).toLocaleDateString()}. Days remaining for limit: ${daysLeft}`);
        return res.json({
          success: false,
          reason: `Milestone email rate-limited. Please wait ${daysLeft} more day(s) before another milestone email can be sent.`
        });
      }

      const nodemailer = await import("nodemailer");
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("[EMAIL WARNING] SMTP credentials missing. Cannot send milestone email.");
        return res.json({ success: false, reason: "SMTP credentials not configured" });
      }

      const transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || "gmail",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      const updates: Record<string, any> = {};
      let sentNotification = false;
      let milestoneType = "";

      // Check 50K Milestone (Highest priority)
      if (points >= 50000 && !userProfile.notified50k) {
        const mailOptions = {
          from: process.env.EMAIL_FROM || "ChessMed Academy <noreply@chessmed.com>",
          to: email,
          subject: "🏆 CONGRATS: You unlocked the 50,000 XP Trophy Milestone!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f8fafc; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
              <div style="background: linear-gradient(135deg, #1e1b4b, #14532d); padding: 40px 30px; text-align: center; border-bottom: 2px solid #f59e0b;">
                <span style="font-size: 50px;">🏆</span>
                <h1 style="color: #ffffff; margin: 15px 0 5px 0; font-size: 28px; font-weight: 900; letter-spacing: -0.025em; text-transform: uppercase;">50K XP Elite Master Unlocked!</h1>
                <p style="color: #a7f3d0; margin: 0; font-size: 14px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;">ChessMed Legendary Masters</p>
              </div>
              <div style="padding: 40px 30px; line-height: 1.6;">
                <p style="font-size: 16px; font-weight: bold; color: #ffffff; margin-top: 0;">Hail Grandmaster ${name}!</p>
                <p style="font-size: 15px; color: #cbd5e1; margin-bottom: 20px;">
                  This is a legendary moment. You have climbed the supreme apex of the ChessMed learning platform, officially crossing the grand milestone of <strong>50,000+ XP points</strong>! This demonstrates incredible strategic skill, lore mastery, and tournament endurance.
                </p>
                
                <div style="background: #111827; border: 2px solid #f59e0b; padding: 25px; border-radius: 12px; margin: 30px 0;">
                  <h3 style="margin: 0 0 10px 0; color: #f59e0b; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">👑 Grand Prize: Custom Marble & Wood ChessMed Trophy</h3>
                  <p style="margin: 0; color: #94a3b8; font-size: 14px;">
                    To honor your legendary achievement, you have unlocked the ultimate award: a beautiful, physical <strong>Marble & Wood Core ChessMed Trophy</strong>, custom-engraved with your name and ChessMed Academy credentials!
                  </p>
                </div>

                <div style="background: #1e1b4b; border: 1px solid #16a34a; padding: 20px; border-radius: 10px; margin: 30px 0;">
                  <p style="margin: 0 0 15px 0; font-weight: bold; color: #ffffff; font-size: 15px;">👉 Provide Your Delivery Information:</p>
                  <p style="margin: 0 0 15px 0; color: #cbd5e1; font-size: 13.5px; line-height: 1.5;">
                    To dispatch your physical reward, please update your <strong>shipping address, mobile number with country code, and pincode</strong> on your ChessMed dashboard, or reply directly to this email with the details:
                  </p>
                  <div style="background: #030712; border: 1px dashed #16a34a; padding: 15px; border-radius: 8px; color: #e2e8f0; font-size: 13px;">
                    <span style="font-family: monospace;">
                      - 📞 Phone/Mobile No:<br>
                      - 🏠 Complete Delivery Address:<br>
                      - 📌 Pincode/Zip Code:
                    </span>
                  </div>
                  <p style="margin: 15px 0 0 0; text-align: center;">
                    <a href="https://${host}/" style="display: inline-block; background-color: #f59e0b; color: #020617; text-decoration: none; font-weight: 900; font-size: 14px; padding: 12px 28px; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);">Go to Profile & Save Address</a>
                  </p>
                </div>

                <div style="margin: 40px 0 20px 0; padding: 25px; border: 1px solid #1e293b; background: linear-gradient(to right, #090d16, #030712); border-left: 4px solid #10b981; border-radius: 8px; text-align: center;">
                  <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 16px; font-weight: 800;">🚀 Step Up to the Elite Rank! ♟️</h4>
                  <p style="margin: 0; color: #94a3b8; font-size: 13.5px; line-height: 1.5;">
                    Ready to take your game into global tournaments? Book a <strong>1-on-1 Free Coaching Trial Class</strong> with our legendary masters to polish your endgames and openings!
                  </p>
                  <a href="https://${host}/book-free-trial" style="display: inline-block; margin-top: 15px; color: #10b981; font-weight: bold; text-decoration: underline; font-size: 14px;">Book Your Free FIDE Trial Class Now →</a>
                </div>

                <hr style="border: none; border-top: 1px solid #1e293b; margin: 30px 0;">
                <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0; font-style: italic;">
                  This is ChessMed History. Thank you for being a part of this prestigious academy catalog!
                </p>
              </div>
            </div>
          `
        };

        await transporter.sendMail(mailOptions);
        updates.notified50k = true;
        updates.lastMilestoneEmailSentAt = Date.now();
        sentNotification = true;
        milestoneType = "50K_trophy";
      }

      // Check 25K Milestone
      if (points >= 25000 && !userProfile.notified25k && !sentNotification) {
        const mailOptions = {
          from: process.env.EMAIL_FROM || "ChessMed Academy <noreply@chessmed.com>",
          to: email,
          subject: "🎖️ CONGRATS: You unlocked the 25,000 XP Gold Medal Milestone!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f8fafc; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
              <div style="background: linear-gradient(135deg, #1e1b4b, #311005); padding: 40px 30px; text-align: center; border-bottom: 2px solid #eab308;">
                <span style="font-size: 50px;">🎖️</span>
                <h1 style="color: #ffffff; margin: 15px 0 5px 0; font-size: 28px; font-weight: 900; letter-spacing: -0.025em; text-transform: uppercase;">25K XP Medal Unlocked!</h1>
                <p style="color: #fca5a5; margin: 0; font-size: 14px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;">ChessMed Elite Academy</p>
              </div>
              <div style="padding: 40px 30px; line-height: 1.6;">
                <p style="font-size: 16px; font-weight: bold; color: #ffffff; margin-top: 0;">Congratulations ${name}!</p>
                <p style="font-size: 15px; color: #cbd5e1; margin-bottom: 20px;">
                  Incredible news! You have officially scaled the rank list and surpassed an absolute milestone of <strong>25,000+ XP points</strong> in the ChessMed Academy. This ranks you among our finest chess masters-in-the-making!
                </p>
                
                <div style="background: #111827; border: 2px solid #eab308; padding: 25px; border-radius: 12px; margin: 30px 0;">
                  <h3 style="margin: 0 0 10px 0; color: #eab308; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">🥇 Your Reward: Custom Physically Engraved Gold Medal</h3>
                  <p style="margin: 0; color: #cbd5e1; font-size: 14px;">
                    As a testament to your unparalleled consistency, dedication, and chess discipline, you have earned a premier, physical <strong>ChessMed Custom Gold Medal</strong> delivered straight to your door!
                  </p>
                </div>

                <div style="background: #1e1b4b; border: 1px solid #3730a3; padding: 20px; border-radius: 10px; margin: 30px 0;">
                  <p style="margin: 0 0 15px 0; font-weight: bold; color: #ffffff; font-size: 15px;">👉 Provide Your Delivery Information:</p>
                  <p style="margin: 0 0 15px 0; color: #cbd5e1; font-size: 13.5px; line-height: 1.5;">
                    To dispatch your physical reward, please update your <strong>shipping address, mobile number with country code, and pincode</strong> on your ChessMed dashboard, or reply directly to this email with the details:
                  </p>
                  <div style="background: #030712; border: 1px dashed #4338ca; padding: 15px; border-radius: 8px; color: #e2e8f0; font-size: 13px;">
                    <span style="font-family: monospace;">
                      - 📞 Phone/Mobile No:<br>
                      - 🏠 Complete Delivery Address:<br>
                      - 📌 Pincode/Zip Code:
                    </span>
                  </div>
                  <p style="margin: 15px 0 0 0; text-align: center;">
                    <a href="https://${host}/" style="display: inline-block; background-color: #eab308; color: #020617; text-decoration: none; font-weight: 900; font-size: 14px; padding: 12px 28px; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 4px 14px rgba(234, 179, 8, 0.3);">Go to Profile & Save Address</a>
                  </p>
                </div>

                <div style="margin: 40px 0 20px 0; padding: 25px; border: 1px solid #1e293b; background: linear-gradient(to right, #090d16, #030712); border-left: 4px solid #3b82f6; border-radius: 8px; text-align: center;">
                  <h4 style="margin: 0 0 8px 0; color: #3b82f6; font-size: 16px; font-weight: 800;">🚀 Step Up to the Next Level! ♟️</h4>
                  <p style="margin: 0; color: #94a3b8; font-size: 13.5px; line-height: 1.5;">
                    Are you ready to skyrocket your rating? Book a <strong>1-on-1 Free Coaching Trial Class</strong> with our International Masters to improve your chess gameplay.
                  </p>
                  <a href="https://${host}/book-free-trial" style="display: inline-block; margin-top: 15px; color: #3b82f6; font-weight: bold; text-decoration: underline; font-size: 14px;">Book Your Free FIDE Trial Class Now →</a>
                </div>

                <hr style="border: none; border-top: 1px solid #1e293b; margin: 30px 0;">
                <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0; font-style: italic;">
                  Keep learning, keep winning! You're closer than ever to the grand elite 50,000 XP Trophy.
                </p>
              </div>
            </div>
          `
        };

        await transporter.sendMail(mailOptions);
        updates.notified25k = true;
        updates.lastMilestoneEmailSentAt = Date.now();
        sentNotification = true;
        if (!milestoneType) milestoneType = "25K_medal";
      }

      if (sentNotification) {
        if (userRef) {
          try {
            await userRef.update(updates);
            console.log(`[MILESTONE SUCCESS] Sent milestone email (${milestoneType}) to ${email} and saved state directly via Admin SDK.`);
          } catch {
            console.log(`[MILESTONE DB INFO] Sent email to ${email}. State will be updated by client SDK.`);
          }
        }
        return res.json({ success: true, notified: milestoneType });
      }

      return res.json({ success: false, reason: "No milestone conditions met or notifications already sent." });
    } catch (error: any) {
      console.warn("[MILESTONE CHECK NOTICE]", error?.message || error);
      return res.json({ success: false, reason: error?.message || "Failed to process milestones check" });
    }
  });

  // API Route: Send a manual test milestone email (For UI verification / Admin trigger)
  app.post("/api/send-test-milestone", async (req, res) => {
    try {
      const { targetEmail, milestoneType, name: inputName } = req.body;
      if (!targetEmail) {
        return res.status(400).json({ error: "targetEmail is required" });
      }
      if (!milestoneType || (milestoneType !== "25k" && milestoneType !== "550k" && milestoneType !== "50k")) {
        return res.status(400).json({ error: "milestoneType must be either '25k' or '50k'" });
      }

      const name = inputName || "Challenger Master";
      const host = req.headers.host || "academy.chessmed.com";

      const nodemailer = await import("nodemailer");
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("[EMAIL WARNING] SMTP credentials missing. Cannot send test milestone email.");
        return res.json({ success: false, reason: "SMTP credentials not configured in environment variables (EMAIL_USER/EMAIL_PASS)." });
      }

      const transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || "gmail",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      let mailOptions;

      if (milestoneType === "50k") {
        mailOptions = {
          from: process.env.EMAIL_FROM || "ChessMed Academy <noreply@chessmed.com>",
          to: targetEmail,
          subject: "🏆 TEST: You unlocked the 50,000 XP Trophy Milestone!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f8fafc; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
              <div style="background: linear-gradient(135deg, #1e1b4b, #14532d); padding: 40px 30px; text-align: center; border-bottom: 2px solid #f59e0b;">
                <span style="font-size: 50px;">🏆</span>
                <h1 style="color: #ffffff; margin: 15px 0 5px 0; font-size: 28px; font-weight: 900; letter-spacing: -0.025em; text-transform: uppercase;">50K XP Elite Master Unlocked!</h1>
                <p style="color: #a7f3d0; margin: 0; font-size: 14px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;">ChessMed Legendary Masters</p>
              </div>
              <div style="padding: 40px 30px; line-height: 1.6;">
                <p style="font-size: 16px; font-weight: bold; color: #ffffff; margin-top: 0;">Hail Grandmaster ${name}!</p>
                <p style="font-size: 15px; color: #cbd5e1; margin-bottom: 20px;">
                  This is a legendary moment. You have climbed the supreme apex of the ChessMed learning platform, officially crossing the grand milestone of <strong>50,000+ XP points</strong>! This demonstrates incredible strategic skill, lore mastery, and tournament endurance.
                </p>
                
                <div style="background: #111827; border: 2px solid #f59e0b; padding: 25px; border-radius: 12px; margin: 30px 0;">
                  <h3 style="margin: 0 0 10px 0; color: #f59e0b; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">👑 Grand Prize: Custom Marble & Wood ChessMed Trophy</h3>
                  <p style="margin: 0; color: #94a3b8; font-size: 14px;">
                    To honor your legendary achievement, you have unlocked the ultimate award: a beautiful, physical <strong>Marble & Wood Core ChessMed Trophy</strong>, custom-engraved with your name and ChessMed Academy credentials!
                  </p>
                </div>

                <div style="background: #1e1b4b; border: 1px solid #16a34a; padding: 20px; border-radius: 10px; margin: 30px 0;">
                  <p style="margin: 0 0 15px 0; font-weight: bold; color: #ffffff; font-size: 15px;">👉 Provide Your Delivery Information:</p>
                  <p style="margin: 0 0 15px 0; color: #cbd5e1; font-size: 13.5px; line-height: 1.5;">
                    To dispatch your physical reward, please update your <strong>shipping address, mobile number with country code, and pincode</strong> on your ChessMed dashboard, or reply directly to this email with the details:
                  </p>
                  <div style="background: #030712; border: 1px dashed #16a34a; padding: 15px; border-radius: 8px; color: #e2e8f0; font-size: 13px;">
                    <span style="font-family: monospace;">
                      - 📞 Phone/Mobile No:<br>
                      - 🏠 Complete Delivery Address:<br>
                      - 📌 Pincode/Zip Code:
                    </span>
                  </div>
                  <p style="margin: 15px 0 0 0; text-align: center;">
                    <a href="https://${host}/" style="display: inline-block; background-color: #f59e0b; color: #020617; text-decoration: none; font-weight: 900; font-size: 14px; padding: 12px 28px; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);">Go to Profile & Save Address</a>
                  </p>
                </div>

                <div style="margin: 40px 0 20px 0; padding: 25px; border: 1px solid #1e293b; background: linear-gradient(to right, #090d16, #030712); border-left: 4px solid #10b981; border-radius: 8px; text-align: center;">
                  <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 16px; font-weight: 800;">🚀 Step Up to the Elite Rank! ♟️</h4>
                  <p style="margin: 0; color: #94a3b8; font-size: 13.5px; line-height: 1.5;">
                    Ready to take your game into global tournaments? Book a <strong>1-on-1 Free Coaching Trial Class</strong> with our legendary masters to polish your endgames and openings!
                  </p>
                  <a href="https://${host}/book-free-trial" style="display: inline-block; margin-top: 15px; color: #10b981; font-weight: bold; text-decoration: underline; font-size: 14px;">Book Your Free FIDE Trial Class Now →</a>
                </div>

                <hr style="border: none; border-top: 1px solid #1e293b; margin: 30px 0;">
                <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0; font-style: italic;">
                  This is ChessMed History. Thank you for being a part of this prestigious academy catalog!
                </p>
              </div>
            </div>
          `
        };
      } else {
        mailOptions = {
          from: process.env.EMAIL_FROM || "ChessMed Academy <noreply@chessmed.com>",
          to: targetEmail,
          subject: "🎖️ TEST: You unlocked the 25,000 XP Gold Medal Milestone!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f8fafc; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
              <div style="background: linear-gradient(135deg, #1e1b4b, #311005); padding: 40px 30px; text-align: center; border-bottom: 2px solid #eab308;">
                <span style="font-size: 50px;">🎖️</span>
                <h1 style="color: #ffffff; margin: 15px 0 5px 0; font-size: 28px; font-weight: 900; letter-spacing: -0.025em; text-transform: uppercase;">25K XP Medal Unlocked!</h1>
                <p style="color: #fca5a5; margin: 0; font-size: 14px; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;">ChessMed Elite Academy</p>
              </div>
              <div style="padding: 40px 30px; line-height: 1.6;">
                <p style="font-size: 16px; font-weight: bold; color: #ffffff; margin-top: 0;">Congratulations ${name}!</p>
                <p style="font-size: 15px; color: #cbd5e1; margin-bottom: 20px;">
                  Incredible news! You have officially scaled the rank list and surpassed an absolute milestone of <strong>25,000+ XP points</strong> in the ChessMed Academy. This ranks you among our finest chess masters-in-the-making!
                </p>
                
                <div style="background: #111827; border: 2px solid #eab308; padding: 25px; border-radius: 12px; margin: 30px 0;">
                  <h3 style="margin: 0 0 10px 0; color: #eab308; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">🥇 Your Reward: Custom Physically Engraved Gold Medal</h3>
                  <p style="margin: 0; color: #cbd5e1; font-size: 14px;">
                    As a testament to your unparalleled consistency, dedication, and chess discipline, you have earned a premier, physical <strong>ChessMed Custom Gold Medal</strong> delivered straight to your door!
                  </p>
                </div>

                <div style="background: #1e1b4b; border: 1px solid #3730a3; padding: 20px; border-radius: 10px; margin: 30px 0;">
                  <p style="margin: 0 0 15px 0; font-weight: bold; color: #ffffff; font-size: 15px;">👉 Provide Your Delivery Information:</p>
                  <p style="margin: 0 0 15px 0; color: #cbd5e1; font-size: 13.5px; line-height: 1.5;">
                    To dispatch your physical reward, please update your <strong>shipping address, mobile number with country code, and pincode</strong> on your ChessMed dashboard, or reply directly to this email with the details:
                  </p>
                  <div style="background: #030712; border: 1px dashed #4338ca; padding: 15px; border-radius: 8px; color: #e2e8f0; font-size: 13px;">
                    <span style="font-family: monospace;">
                      - 📞 Phone/Mobile No:<br>
                      - 🏠 Complete Delivery Address:<br>
                      - 📌 Pincode/Zip Code:
                    </span>
                  </div>
                  <p style="margin: 15px 0 0 0; text-align: center;">
                    <a href="https://${host}/" style="display: inline-block; background-color: #eab308; color: #020617; text-decoration: none; font-weight: 900; font-size: 14px; padding: 12px 28px; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 4px 14px rgba(234, 179, 8, 0.3);">Go to Profile & Save Address</a>
                  </p>
                </div>

                <div style="margin: 40px 0 20px 0; padding: 25px; border: 1px solid #1e293b; background: linear-gradient(to right, #090d16, #030712); border-left: 4px solid #3b82f6; border-radius: 8px; text-align: center;">
                  <h4 style="margin: 0 0 8px 0; color: #3b82f6; font-size: 16px; font-weight: 800;">🚀 Step Up to the Next Level! ♟️</h4>
                  <p style="margin: 0; color: #94a3b8; font-size: 13.5px; line-height: 1.5;">
                    Are you ready to skyrocket your rating? Book a <strong>1-on-1 Free Coaching Trial Class</strong> with our International Masters to improve your chess gameplay.
                  </p>
                  <a href="https://${host}/book-free-trial" style="display: inline-block; margin-top: 15px; color: #3b82f6; font-weight: bold; text-decoration: underline; font-size: 14px;">Book Your Free FIDE Trial Class Now →</a>
                </div>

                <hr style="border: none; border-top: 1px solid #1e293b; margin: 30px 0;">
                <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0; font-style: italic;">
                  Keep learning, keep winning! You're closer than ever to the grand elite 50,000 XP Trophy.
                </p>
              </div>
            </div>
          `
        };
      }

      const info = await transporter.sendMail(mailOptions);
      console.log(`[TEST EMAIL SUCCESS] Sent test milestone (${milestoneType}) to ${targetEmail}: ${info.messageId}`);
      return res.json({ success: true, messageId: info.messageId });
    } catch (error: any) {
      console.error("[TEST EMAIL ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to send test email" });
    }
  });

  // API Route: Send Confirmation Email (Client-side & Post-payment trigger, strictly deduplicated)
  app.post("/api/send-confirmation", async (req, res) => {
    try {
      const { email, name, tournament, link, date, orderId, paymentId, regData } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Recipient email is required" });
      }

      // If full registration payload provided, also store it
      if (regData) {
        try {
          upsertStoredRegistration(regData);
        } catch (stErr) {
          console.warn("[SEND-CONFIRMATION STORAGE NOTICE]", stErr);
        }
      }

      const tournamentName = tournament || "ChessMed Sunday Grand Rapid Championship";
      const tournamentLink = link || "https://lichess.org/tournament/HcugPUZ2";
      const tournamentDate = date || "Sunday, October 25, 2026 at 11:00 AM IST";

      const result = await sendEmail(
        email, 
        name || "Chess Champion", 
        tournamentName, 
        tournamentLink, 
        req.headers.host || "academy.chessmed.com",
        tournamentDate,
        orderId,
        paymentId
      );
      res.json(result);
    } catch (error: any) {
      console.error("[CONFIRMATION EMAIL ERROR]", error);
      res.status(500).json({ error: error?.message || "Failed to send confirmation email" });
    }
  });

  // API Route: Record & Persist Tournament Registration (Server Authoritative)
  app.post("/api/tournament-registration", async (req, res) => {
    try {
      const regData = req.body;
      if (!regData || !regData.email) {
        return res.status(400).json({ error: "Email and registration data are required" });
      }

      console.log(`[REGISTRATION POST] Recording registration for ${regData.email} (${regData.name})...`);

      const saved = upsertStoredRegistration({
        ...regData,
        paymentStatus: regData.paymentStatus || 'completed',
        verified: true,
        createdAt: regData.createdAt || new Date().toISOString()
      });

      // Send single confirmation email (deduplicated against webhook)
      try {
        await sendEmail(
          regData.email,
          regData.name || regData.studentName || "Chess Champion",
          regData.tournamentName || "ChessMed Sunday Grand Rapid Championship",
          regData.link || "https://lichess.org/tournament/HcugPUZ2",
          req.headers.host || "academy.chessmed.com",
          regData.tournamentDate || "Sunday, October 25, 2026 at 11:00 AM IST",
          regData.orderId,
          regData.paymentId
        );
      } catch (mailErr) {
        console.warn("[REGISTRATION DISPATCH NOTICE] Email notice:", mailErr);
      }

      res.json({ success: true, registration: saved });
    } catch (error: any) {
      console.error("[REGISTRATION API ERROR]", error);
      res.status(500).json({ error: error?.message || "Failed to save registration" });
    }
  });

  // API Route: Get All Stored Tournament Registrations
  app.get("/api/tournament-registrations", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const registrations = getStoredRegistrations();
      res.json(registrations);
    } catch (error: any) {
      shopError(res, error, "GET REGISTRATIONS ERROR");
    }
  });

  // API Route: Public Certificate Search for 25th Oct Tournament Participants
  app.all("/api/certificates/search", async (req, res) => {
    try {
      const q = String(req.body?.query || req.query.q || req.query.email || req.body?.email || "").trim().toLowerCase();
      const phoneQ = String(req.body?.phone || req.query.phone || "").replace(/\D/g, "");
      
      if (!q && !phoneQ) {
        return res.status(400).json({ error: "Please provide an email, phone number, or lichess username to search." });
      }

      // Security: registrations are no longer readable from the browser (firestore.rules: admin only), so this
      // search also looks in Firestore (Admin SDK). Only EXACT matches, and other people's contact details are
      // never sent back (a search for "a" used to return every registration with its email and phone).
      const allRegistrations: any[] = [...getStoredRegistrations()];
      try {
        const { adminDb } = await getVerifyAdmin();
        const raw = String(req.body?.query || req.query.q || req.query.email || req.body?.email || "").trim();
        const terms = Array.from(new Set([q, raw, q.replace(/^@/, ""), raw.replace(/^@/, "")].filter((t) => t && t.length >= 3))).slice(0, 4);
        const known = new Set(allRegistrations.map((r: any) => String(r.id)));
        for (const field of ["email", "lichessUsername"]) {
          for (const t of terms) {
            const snap = await adminDb.collection("tournament-registrations").where(field, "==", t).limit(20).get();
            snap.docs.forEach((d) => { if (!known.has(d.id)) { known.add(d.id); allRegistrations.push({ id: d.id, ...d.data() }); } });
          }
        }
      } catch (dbErr: any) {
        console.warn("[CERTIFICATE SEARCH] Firestore lookup skipped:", dbErr?.message || dbErr);
      }

      const samePhone = (a: string, b: string) => a.length >= 10 && b.length >= 10 && (a.endsWith(b) || b.endsWith(a));
      const matches = allRegistrations.filter((reg: any) => {
        const email = String(reg.email || "").toLowerCase().trim();
        const phone = String(reg.phone || "").replace(/\D/g, "");
        const lichess = String(reg.lichessUsername || "").toLowerCase().trim();
        const name = String(reg.name || reg.studentName || "").toLowerCase().trim();
        const id = String(reg.id || "").toLowerCase().trim();
        const orderId = String(reg.orderId || reg.razorpayOrderId || "").toLowerCase().trim();
        const payId = String(reg.paymentId || reg.razorpayPaymentId || "").toLowerCase().trim();

        if (q) {
          if (email && email === q) return true;
          if (lichess && lichess === q.replace(/^@/, "")) return true;
          if (name && name === q) return true;
          if (id && id === q) return true;
          if (orderId && orderId === q) return true;
          if (payId && payId === q) return true;
          if (phone && samePhone(phone, q.replace(/\D/g, ""))) return true;
        }

        if (phoneQ && phone && samePhone(phone, phoneQ)) {
          return true;
        }

        return false;
      });

      // Format clean, safe public certificate objects (no phone; email only when it is what was searched for)
      const formatted = matches.map((reg: any) => ({
        id: reg.id,
        name: reg.name || reg.studentName || "Tournament Participant",
        studentName: reg.studentName || reg.name || "Tournament Participant",
        email: String(reg.email || "").toLowerCase().trim() === q ? reg.email : undefined,
        lichessUsername: reg.lichessUsername,
        tournamentName: reg.tournamentName || "ChessMed Sunday Grand Rapid Championship",
        tournamentDate: "Sunday, October 25, 2026",
        paymentStatus: reg.paymentStatus || "completed",
        verified: true,
        certificateCode: `CM-TMT-OCT25-${String(reg.id).replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase() || "2026"}`,
        createdAt: reg.createdAt || reg.registeredAt || new Date("2026-10-25T11:00:00Z").toISOString()
      }));

      return res.json({ success: true, count: formatted.length, certificates: formatted });
    } catch (err: any) {
      console.error("[CERTIFICATE SEARCH ERROR]", err);
      res.status(500).json({ error: err?.message || "Search failed" });
    }
  });

  // API Route: Update Status / WhatsApp sent for a Tournament Registration
  app.patch("/api/tournament-registration/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const updates = req.body || {};
      const current = getStoredRegistrations();
      const index = current.findIndex(item => item.id === id);
      if (index >= 0) {
        current[index] = { ...current[index], ...updates, updatedAt: new Date().toISOString() };
        saveStoredRegistrations(current);
        return res.json({ success: true, registration: current[index] });
      }
      res.status(404).json({ error: "Registration not found" });
    } catch (error: any) {
      shopError(res, error, "PATCH REGISTRATION ERROR");
    }
  });

  // API Route: Delete a Tournament Registration
  app.delete("/api/tournament-registration/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const current = getStoredRegistrations();
      const filtered = current.filter(item => item.id !== id);
      saveStoredRegistrations(filtered);
      res.json({ success: true, deleted: id });
    } catch (error: any) {
      shopError(res, error, "DELETE REGISTRATION ERROR");
    }
  });

  /** Duplicate key for leads: contact messages are never duplicates; bookings group by kind + email/phone. */
  const leadDedupeKey = (l: any): string => {
    const src = String(l?.source || "trial_form");
    if (src === "contact_form") return `id:${l?.id}`;
    const em = String(l?.email || "").toLowerCase().trim();
    const ph = String(l?.phone || "").replace(/\D/g, "");
    return `${src}|` + (em ? `email:${em}` : (ph.length >= 7 ? `phone:${ph.slice(-10)}` : `id:${l?.id}`));
  };

  // API Route: Record & Persist Lead (Server Authoritative)
  app.post("/api/leads", async (req, res) => {
    try {
      const leadData = req.body;
      if (!leadData || (!leadData.email && !leadData.phone)) {
        return res.status(400).json({ error: "Contact email or phone is required" });
      }

      if (isServerFakeLead(leadData)) {
        return res.status(400).json({ error: "Synthetic/placeholder lead rejected" });
      }

      const saved = upsertStoredLead(leadData);
      res.json({ success: true, lead: saved });
    } catch (error: any) {
      console.error("[LEAD API ERROR]", error);
      res.status(500).json({ error: error?.message || "Failed to save lead" });
    }
  });

  // API Route: Get All Authentic Stored Leads
  app.get("/api/leads", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const leads = getStoredLeads();
      res.json(leads);
    } catch (error: any) {
      shopError(res, error, "GET LEADS ERROR");
    }
  });

  // API Route: Update a Lead (WhatsApp sent, status)
  app.patch("/api/lead/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const updates = req.body || {};
      const current = getStoredLeads();
      const index = current.findIndex(item => item.id === id);
      if (index >= 0) {
        current[index] = { ...current[index], ...updates, updatedAt: new Date().toISOString() };
        saveStoredLeads(current);
        return res.json({ success: true, lead: current[index] });
      }
      res.status(404).json({ error: "Lead not found" });
    } catch (error: any) {
      res.status(error?.status || 500).json({ error: error?.message });
    }
  });

  // API Route: Delete a Lead
  app.delete("/api/lead/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const current = getStoredLeads();
      const filtered = current.filter(item => item.id !== id);
      saveStoredLeads(filtered);
      res.json({ success: true, deleted: id });
    } catch (error: any) {
      res.status(error?.status || 500).json({ error: error?.message });
    }
  });

  // API Route: Purge any fake / placeholder leads or registrations from server stores
  app.post("/api/admin/purge-fake-leads", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const regs = getStoredRegistrations();
      const cleanRegs = regs.filter(r => !isServerFakeLead(r));
      saveStoredRegistrations(cleanRegs);

      const leads = getStoredLeads();
      const cleanLeads = leads.filter(l => !isServerFakeLead(l));
      saveStoredLeads(cleanLeads);

      res.json({
        success: true,
        purgedRegistrations: regs.length - cleanRegs.length,
        purgedLeads: leads.length - cleanLeads.length,
        remainingRegistrations: cleanRegs.length,
        remainingLeads: cleanLeads.length
      });
    } catch (error: any) {
      res.status(error?.status || 500).json({ error: error?.message });
    }
  });

  // API Route: Clean & Deduplicate Leads & Registrations across Server & Firestore
  app.post("/api/admin/deduplicate-leads", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      let firestoreLeadsDeleted = 0;
      let firestoreRegsDeleted = 0;

      // 1. Clean local files
      const localRegs = getStoredRegistrations();
      const regMap = new Map();
      for (const r of localRegs) {
        const em = String(r.email || "").toLowerCase().trim();
        const ph = String(r.phone || "").replace(/\D/g, "");
        const k = em ? `email:${em}` : (ph.length >= 7 ? `phone:${ph.slice(-10)}` : r.id);
        if (!regMap.has(k)) {
          regMap.set(k, { ...r });
        } else {
          const existing = regMap.get(k);
          if (r.paymentStatus === 'completed' || r.paymentStatus === 'verified') {
            existing.paymentStatus = 'completed';
            existing.verified = true;
          }
        }
      }
      const uniqueLocalRegs = Array.from(regMap.values());
      saveStoredRegistrations(uniqueLocalRegs);

      const localLeads = getStoredLeads();
      const leadMap = new Map();
      for (const l of localLeads) {
        const k = leadDedupeKey(l);
        if (!leadMap.has(k)) {
          leadMap.set(k, { ...l });
        }
      }
      const uniqueLocalLeads = Array.from(leadMap.values());
      saveStoredLeads(uniqueLocalLeads);

      // 2. Clean Firestore if config is present
      try {
        const fsMod = await import("fs");
        const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
        if (fsMod.existsSync(cfgPath)) {
          const cfg = JSON.parse(fsMod.readFileSync(cfgPath, "utf-8"));
          void cfg;
          // Admin SDK: the browser SDK has no login on the server, so the locked rules would block it.
          const fDb = me.db;

          // Deduplicate Firestore leads
          const lSnap = await fDb.collection("leads").get();
          const fLeadGroups = new Map<string, any[]>();
          lSnap.forEach((d: any) => {
            const data: any = { id: d.id, ...d.data() };
            const k = leadDedupeKey(data);
            if (!fLeadGroups.has(k)) fLeadGroups.set(k, []);
            fLeadGroups.get(k)!.push(data);
          });

          for (const [, items] of fLeadGroups.entries()) {
            if (items.length > 1) {
              items.sort((a: any, b: any) => {
                const aTime = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
                const bTime = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
                return bTime - aTime;
              });
              for (let i = 1; i < items.length; i++) {
                await fDb.collection("leads").doc(items[i].id).delete().catch(() => {});
                firestoreLeadsDeleted++;
              }
            }
          }

          // Deduplicate Firestore tournament registrations
          const rSnap = await fDb.collection("tournament-registrations").get();
          const fRegGroups = new Map<string, any[]>();
          rSnap.forEach((d: any) => {
            const data: any = { id: d.id, ...d.data() };
            const em = String(data.email || "").toLowerCase().trim();
            const ph = String(data.phone || "").replace(/\D/g, "");
            const k = em ? `email:${em}` : (ph.length >= 7 ? `phone:${ph.slice(-10)}` : d.id);
            if (!fRegGroups.has(k)) fRegGroups.set(k, []);
            fRegGroups.get(k)!.push(data);
          });

          for (const [, items] of fRegGroups.entries()) {
            if (items.length > 1) {
              items.sort((a: any, b: any) => {
                const aPaid = (a.paymentStatus === 'completed' || a.paymentStatus === 'verified') ? 1 : 0;
                const bPaid = (b.paymentStatus === 'completed' || b.paymentStatus === 'verified') ? 1 : 0;
                if (aPaid !== bPaid) return bPaid - aPaid;
                const aTime = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
                const bTime = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
                return bTime - aTime;
              });
              for (let i = 1; i < items.length; i++) {
                await fDb.collection("tournament-registrations").doc(items[i].id).delete().catch(() => {});
                firestoreRegsDeleted++;
              }
            }
          }
        }
      } catch (fErr) {
        console.warn("[DEDUPLICATE API] Firestore pass notice:", fErr);
      }

      res.json({
        success: true,
        cleanedLocalRegistrations: localRegs.length - uniqueLocalRegs.length,
        cleanedLocalLeads: localLeads.length - uniqueLocalLeads.length,
        firestoreLeadsDeleted,
        firestoreRegsDeleted,
        totalCleaned: (localRegs.length - uniqueLocalRegs.length) + (localLeads.length - uniqueLocalLeads.length) + firestoreLeadsDeleted + firestoreRegsDeleted
      });
    } catch (error: any) {
      console.error("[DEDUPLICATE LEADS ERROR]", error);
      res.status(error?.status || 500).json({ error: error?.message });
    }
  });

  // ==========================================
  // SHOP ORDERS (physical prizes)
  // Orders hold names, emails, phones and home addresses, so every route needs a signed-in Firebase user:
  // a player sees/creates only their own orders; only the admin can see all, update or delete.
  // Orders are saved in Firestore `shop_orders` (Admin SDK) so they survive Cloud Run restarts; the old
  // data/shop_orders.json file is still read so orders saved before this change keep showing.
  // ==========================================
  // Admin account(s): set ADMIN_EMAILS on Cloud Run (comma-separated, must be a verified Google/email sign-in).
  const SHOP_ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (SHOP_ADMIN_EMAILS.length === 0) console.warn("[SHOP ORDERS] ADMIN_EMAILS is not set: the admin page will not see all orders.");

  const shopCaller = async (req: express.Request) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!m) throw Object.assign(new Error("Please sign in."), { status: 401 });
    const admin = await referralAdmin();
    const decoded = await admin.auth.verifyIdToken(m[1]).catch(() => null);
    if (!decoded) throw Object.assign(new Error("Please sign in again."), { status: 401 });
    const email = decoded.email_verified ? String(decoded.email || "").toLowerCase() : "";
    return { uid: decoded.uid, email, isAdmin: !!email && SHOP_ADMIN_EMAILS.includes(email), db: admin.db };
  };

  const shopError = (res: express.Response, e: any, label: string) => {
    const status = e?.status || 500;
    if (status === 500) console.error(`[${label}]`, e);
    res.status(status).json({ error: status === 500 ? "Something went wrong. Please try again." : e.message });
  };

  const orderKey = (o: any) => String(o?.orderNumber || o?.id || "");
  const ownsOrder = (o: any, uid: string, email: string) =>
    o?.userId === uid || (!!email && String(o?.userEmail || "").toLowerCase() === email);

  /** Firestore + legacy file orders, newest first, de-duplicated by order number. */
  const loadShopOrders = async (db: any, filter?: { uid: string; email: string }) => {
    const byKey = new Map<string, any>();
    for (const o of getStoredShopOrders()) {
      if (!filter || ownsOrder(o, filter.uid, filter.email)) byKey.set(orderKey(o), o);
    }
    try {
      const col = db.collection("shop_orders");
      const snaps = filter
        ? [await col.where("userId", "==", filter.uid).get(),
           ...(filter.email ? [await col.where("userEmail", "==", filter.email).get()] : [])]
        : [await col.get()];
      for (const snap of snaps) {
        for (const d of snap.docs) {
          const data = d.data();
          const { timestamp, updatedAtTs, ...rest } = data; // Firestore Timestamps don't serialise nicely
          byKey.set(orderKey(data) || d.id, { ...rest, id: rest.id || d.id });
        }
      }
    } catch (err) {
      console.warn("[SHOP ORDERS] Firestore read failed, using file orders only:", err);
    }
    return [...byKey.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  };

  // API Route: List shop orders (the player's own; all of them for the admin)
  app.get("/api/shop/orders", async (req, res) => {
    try {
      const me = await shopCaller(req);
      res.json(await loadShopOrders(me.db, me.isAdmin ? undefined : { uid: me.uid, email: me.email }));
    } catch (e) {
      shopError(res, e, "GET SHOP ORDERS ERROR");
    }
  });

  // API Route: Record New Prize Redemption Order (only for the signed-in player themself)
  app.post("/api/shop/redeem", async (req, res) => {
    // Physical prize redemption is switched off: XP is now used for virtual titles (/api/titles/claim)
    return res.status(410).json({ error: "Prize redemption has ended. Use your XP to earn titles instead!" });
    try {
      const me = await shopCaller(req);
      const orderData = req.body;
      if (!orderData || !orderData.itemId || !orderData.shippingAddress) {
        return res.status(400).json({ error: "Missing required order or shipping details" });
      }
      if (orderData.userId !== me.uid && !me.isAdmin) {
        return res.status(403).json({ error: "You can only place orders for your own account." });
      }
      if (!me.isAdmin) {
        // Players can't set delivery fields, and can't overwrite someone else's order with the same number.
        orderData.status = "pending_dispatch";
        delete orderData.courierName; delete orderData.trackingNumber; delete orderData.adminNotes;
        const key = orderKey(orderData);
        const inFile = getStoredShopOrders().find((o) => orderKey(o) === key || (orderData.id && o.id === orderData.id));
        const inDb = key ? await me.db.collection("shop_orders").doc(key).get().catch(() => null) : null;
        const owner = inFile?.userId ?? (inDb?.exists ? inDb.data()?.userId : undefined);
        if (owner !== undefined && owner !== me.uid) {
          return res.status(409).json({ error: "Please try placing the order again." });
        }
      }

      // Format parent phone cleanly
      if (orderData.shippingAddress) {
        const addr = orderData.shippingAddress;
        addr.parentPhone = formatServerPhone(addr.countryCode, addr.parentPhone);
      }

      const saved = upsertStoredShopOrder(orderData);
      try {
        await me.db.collection("shop_orders").doc(orderKey(saved)).set({ ...saved, timestamp: new Date() }, { merge: true });
      } catch (err) {
        console.error("[REDEEM PRIZE] Firestore save failed (kept in file):", err);
      }
      res.json({ success: true, order: saved });
    } catch (e) {
      shopError(res, e, "REDEEM PRIZE ERROR");
    }
  });

  /** Finds an order's Firestore doc by doc id or order number. */
  const findOrderDoc = async (db: any, id: string) => {
    const col = db.collection("shop_orders");
    const direct = await col.doc(id).get();
    if (direct.exists) return direct.ref;
    for (const field of ["orderNumber", "id"]) {
      const q = await col.where(field, "==", id).limit(1).get();
      if (!q.empty) return q.docs[0].ref;
    }
    return null;
  };

  // API Route: Update Shop Order Dispatch Status / Tracking Info (admin only)
  app.patch("/api/shop/order/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const { status, courierName, trackingNumber, adminNotes } = req.body || {};
      const updates: Record<string, any> = { updatedAt: new Date().toISOString() };
      if (status !== undefined) updates.status = status;
      if (courierName !== undefined) updates.courierName = courierName;
      if (trackingNumber !== undefined) updates.trackingNumber = trackingNumber;
      if (adminNotes !== undefined) updates.adminNotes = adminNotes;
      if (status === "dispatched") updates.dispatchedAt = updates.updatedAt;
      if (status === "delivered") updates.deliveredAt = updates.updatedAt;

      let order: any = null;
      const current = getStoredShopOrders();
      const index = current.findIndex(item => item.id === id || item.orderNumber === id);
      if (index >= 0) {
        current[index] = { ...current[index], ...updates };
        saveStoredShopOrders(current);
        order = current[index];
      }
      const ref = await findOrderDoc(me.db, id).catch(() => null);
      if (ref) {
        await ref.set(updates, { merge: true });
        if (!order) order = { ...(await ref.get()).data(), ...updates };
      }
      if (!order) return res.status(404).json({ error: "Shop order not found" });
      const { timestamp, ...clean } = order;
      res.json({ success: true, order: clean });
    } catch (e) {
      shopError(res, e, "UPDATE SHOP ORDER ERROR");
    }
  });

  // API Route: Delete / Cancel Shop Order (admin only)
  app.delete("/api/shop/order/:id", async (req, res) => {
    try {
      const me = await shopCaller(req);
      if (!me.isAdmin) return res.status(403).json({ error: "Admins only." });
      const { id } = req.params;
      const current = getStoredShopOrders();
      const filtered = current.filter(item => item.id !== id && item.orderNumber !== id);
      saveStoredShopOrders(filtered);
      const ref = await findOrderDoc(me.db, id).catch(() => null);
      if (ref) await ref.delete();
      res.json({ success: true, deleted: id });
    } catch (e) {
      shopError(res, e, "DELETE SHOP ORDER ERROR");
    }
  });

  // ==========================================
  // WEBSITE ANALYTICS & VISITOR TRACKING APIS
  // ==========================================

  // API Route: Record client pageview or custom activity event
  app.post("/api/analytics/log", (req, res) => {
    try {
      const userAgent = String(req.headers["user-agent"] || "");
      // Filter out automated bots, uptime probes, and search crawlers
      const botPattern = /bot|spider|crawl|slurp|facebookexternalhit|curl|wget|lighthouse|uptime|headless|python|axios|go-http/i;
      if (botPattern.test(userAgent)) {
        return res.json({ ignored: true, reason: "Automated crawler / bot detected" });
      }

      const {
        path: eventPath,
        title,
        referrer,
        sessionId,
        visitorId,
        isMobile,
        deviceType,
        timezone,
        eventType,
        eventData
      } = req.body || {};

      // Ignore logging admin page views to avoid distorting organic player metrics
      if (eventPath && (eventPath.startsWith("/tournament-admin") || eventPath.startsWith("/play-zone/admin"))) {
        return res.json({ ignored: true, reason: "Admin path not logged in visitor metrics" });
      }

      const rawIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "").split(",")[0].trim();
      const ipHash = crypto.createHash("sha256").update(rawIp + "chessmed_salt").digest("hex").slice(0, 12);

      const saved = recordAnalyticsEvent({
        path: eventPath || "/",
        title: title || "",
        referrer: referrer || "",
        sessionId: sessionId || `sess_${ipHash}`,
        visitorId: visitorId || `vis_${ipHash}`,
        ipHash,
        isMobile: Boolean(isMobile),
        deviceType: deviceType || (isMobile ? "mobile" : "desktop"),
        timezone: timezone || "",
        eventType: eventType || "pageview",
        eventData: eventData || null
      });

      res.json({ success: true, eventId: saved.id });
    } catch (err: any) {
      console.warn("[ANALYTICS LOG ERROR]", err);
      res.status(500).json({ error: err?.message || "Failed to record event" });
    }
  });

  // API Route: Retrieve computed traffic statistics, daily active trends, and top pages
  app.get("/api/analytics/stats", (_req, res) => {
    try {
      const events = getStoredAnalyticsEvents();
      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const yesterdayStr = yesterdayDate.toISOString().split("T")[0];

      // Total counters
      const totalPageviews = events.filter(e => !e.eventType || e.eventType === "pageview").length;
      const allVisitorIds = new Set(events.map(e => e.visitorId).filter(Boolean));
      const allSessionIds = new Set(events.map(e => e.sessionId).filter(Boolean));

      // Today
      const todayEvents = events.filter(e => (e.timestamp || "").startsWith(todayStr));
      const todayPageviews = todayEvents.filter(e => !e.eventType || e.eventType === "pageview").length;
      const todayVisitors = new Set(todayEvents.map(e => e.visitorId).filter(Boolean)).size;
      const todaySessions = new Set(todayEvents.map(e => e.sessionId).filter(Boolean)).size;

      // Yesterday
      const yesterdayEvents = events.filter(e => (e.timestamp || "").startsWith(yesterdayStr));
      const yesterdayPageviews = yesterdayEvents.filter(e => !e.eventType || e.eventType === "pageview").length;
      const yesterdayVisitors = new Set(yesterdayEvents.map(e => e.visitorId).filter(Boolean)).size;

      // Active in last 30 minutes
      const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const activeRecentEvents = events.filter(e => e.timestamp && e.timestamp >= thirtyMinsAgo);
      const activeNowVisitors = new Set(activeRecentEvents.map(e => e.sessionId || e.visitorId)).size;

      // 7-day daily trend
      const dailyTrends: any[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const dStr = d.toISOString().split("T")[0];
        const dayLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const dayEvents = events.filter(e => (e.timestamp || "").startsWith(dStr));
        const dayViews = dayEvents.filter(e => !e.eventType || e.eventType === "pageview").length;
        const dayVisitors = new Set(dayEvents.map(e => e.visitorId).filter(Boolean)).size;
        const daySessions = new Set(dayEvents.map(e => e.sessionId).filter(Boolean)).size;
        dailyTrends.push({
          date: dStr,
          label: dayLabel,
          pageviews: dayViews,
          visitors: dayVisitors,
          sessions: daySessions
        });
      }

      // Top Pages
      const pageCounts: Record<string, { count: number; title: string }> = {};
      events.forEach(e => {
        if (!e.eventType || e.eventType === "pageview") {
          const p = e.path || "/";
          if (!pageCounts[p]) {
            pageCounts[p] = { count: 0, title: e.title || p };
          }
          pageCounts[p].count += 1;
        }
      });
      const topPages = Object.entries(pageCounts)
        .map(([p, data]) => ({
          path: p,
          title: data.title,
          views: data.count,
          percentage: totalPageviews > 0 ? Math.round((data.count / totalPageviews) * 100) : 0
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);

      // Device Breakdown
      let mobileCount = 0;
      let desktopCount = 0;
      let tabletCount = 0;
      events.forEach(e => {
        const d = String(e.deviceType || (e.isMobile ? "mobile" : "desktop")).toLowerCase();
        if (d.includes("tablet")) tabletCount++;
        else if (d.includes("mobile")) mobileCount++;
        else desktopCount++;
      });
      const totalDevices = mobileCount + desktopCount + tabletCount || 1;
      const deviceBreakdown = {
        mobile: mobileCount,
        desktop: desktopCount,
        tablet: tabletCount,
        mobilePct: Math.round((mobileCount / totalDevices) * 100),
        desktopPct: Math.round((desktopCount / totalDevices) * 100),
        tabletPct: Math.round((tabletCount / totalDevices) * 100)
      };

      // Top Referrers
      const referrerCounts: Record<string, number> = {};
      events.forEach(e => {
        let ref = (e.referrer || "").trim();
        if (!ref) {
          ref = "Direct / Bookmark";
        } else {
          try {
            const url = new URL(ref);
            ref = url.hostname.replace(/^www\./, "");
          } catch {
            // Keep raw if not URL
          }
        }
        referrerCounts[ref] = (referrerCounts[ref] || 0) + 1;
      });
      const topReferrers = Object.entries(referrerCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

      // Recent Activity Stream (last 30 events)
      const recentEvents = events.slice(-30).reverse().map(e => ({
        id: e.id,
        path: e.path,
        title: e.title,
        eventType: e.eventType || "pageview",
        deviceType: e.deviceType || (e.isMobile ? "mobile" : "desktop"),
        timezone: e.timezone || "UTC",
        timestamp: e.timestamp,
        referrer: e.referrer || ""
      }));

      // GA Config
      const config = getStoredAnalyticsConfig();

      res.json({
        totalVisitors: allVisitorIds.size,
        totalPageviews,
        totalSessions: allSessionIds.size,
        todayVisitors,
        todayPageviews,
        todaySessions,
        yesterdayVisitors,
        yesterdayPageviews,
        activeNowVisitors,
        dailyTrends,
        topPages,
        deviceBreakdown,
        topReferrers,
        recentEvents,
        gaConfig: config
      });
    } catch (err: any) {
      console.error("[ANALYTICS STATS ERROR]", err);
      res.status(500).json({ error: err?.message || "Failed to calculate analytics stats" });
    }
  });

  // API Route: Get Analytics Configuration (GA4 ID)
  app.get("/api/analytics/config", (_req, res) => {
    res.json(getStoredAnalyticsConfig());
  });

  // API Route: Save Analytics Configuration (GA4 ID)
  app.post("/api/analytics/config", (req, res) => {
    try {
      const { gaMeasurementId } = req.body || {};
      const cleanId = String(gaMeasurementId || "").trim();
      saveStoredAnalyticsConfig({ gaMeasurementId: cleanId });
      res.json({ success: true, gaMeasurementId: cleanId });
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  // API Route: Trigger Test Analytics Event (For Admin Verification)
  app.post("/api/analytics/test-event", (req, res) => {
    try {
      const { path: testPath = "/play-zone", label = "Admin Live Test" } = req.body || {};
      const event = recordAnalyticsEvent({
        path: testPath,
        title: `Test Verification - ${label}`,
        referrer: "https://chessmed.com/tournament-admin",
        sessionId: `test_sess_${Date.now()}`,
        visitorId: `test_vis_admin`,
        isMobile: false,
        deviceType: "desktop",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        eventType: "test_verification",
        eventData: { label, verifiedAt: new Date().toISOString() }
      });
      res.json({ success: true, event });
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  // API Route: Send Tournament Reminder Email (Single & Custom with Yahoo/Gmail deliverability optimization)
  app.post("/api/send-reminder", async (req, res) => {
    try {
      const { email, name, tournament, link, dateStr, additionalNotes, customSubject, customText, customHtml, isTest } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Recipient email is required" });
      }

      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("[EMAIL WARNING] SMTP credentials missing (EMAIL_USER / EMAIL_PASS). Cannot send live SMTP.");
        return res.status(400).json({ 
          error: "SMTP credentials not configured on server (EMAIL_USER / EMAIL_PASS). Please use the Yahoo/Gmail Webmail or Mailto fallback options." 
        });
      }

      const transporter = await getEmailTransporter();
      const senderFrom = getSenderFromAddress();
      const isYahoo = /@(yahoo|ymail|rocketmail)\./i.test(email);

      const reminderTitle = tournament || "ChessMed Sunday Grand Rapid Championship";
      const tournamentDateStr = dateStr || "Sunday, October 25, 2026 at 11:00 AM IST";
      const arenaLink = link || "https://lichess.org/tournament/HcugPUZ2";
      const playerName = name || "Chess Champion";

      const subject = customSubject 
        ? customSubject.replace(/\{name\}/gi, playerName).replace(/\{tournament\}/gi, reminderTitle)
        : `REMINDER: Upcoming Chess Tournament - ${reminderTitle}`;

      const plainText = customText 
        ? customText.replace(/\{name\}/gi, playerName).replace(/\{tournament\}/gi, reminderTitle).replace(/\{link\}/gi, arenaLink).replace(/\{date\}/gi, tournamentDateStr)
        : `Upcoming Tournament Reminder! 🏆\n\nHello ${playerName},\n\nThis is a friendly reminder that the ${reminderTitle} is starting soon!\n\nTournament Schedule: ${tournamentDateStr}\nArena Link: ${arenaLink}\n\n${additionalNotes ? `Important Notes:\n${additionalNotes}\n\n` : ''}Quick Checklist:\n1. Make sure you have a registered Lichess account (https://lichess.org/signup).\n2. Login to your Lichess account and click the 'Join' button on the tournament page: ${arenaLink}\n3. Joining before start time is mandatory to get paired!\n4. Keep a stable internet connection.\n\nNeed assistance? Reply to this email or reach us on WhatsApp.\n\nBest regards,\nChessMed Academy Team\nhttps://chessmed.com`;

      const htmlBody = customHtml 
        ? customHtml.replace(/\{name\}/gi, playerName).replace(/\{tournament\}/gi, reminderTitle).replace(/\{link\}/gi, arenaLink).replace(/\{date\}/gi, tournamentDateStr)
        : `
          <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #f59e0b;">
              <span style="font-size: 38px; display: inline-block; margin-bottom: 8px;">🏆</span>
              <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 900; letter-spacing: -0.025em; text-transform: uppercase;">Upcoming Tournament Reminder!</h1>
              <p style="color: #f59e0b; margin: 6px 0 0 0; font-size: 13px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;">ChessMed Grand Arena</p>
            </div>
            
            <div style="padding: 32px 24px;">
              <p style="font-size: 16px; margin-top: 0; color: #0f172a;">Hello <strong>${playerName}</strong>,</p>
              <p style="color: #334155; font-size: 15px;">
                This is a friendly reminder that you are confirmed for the <strong>${reminderTitle}</strong>. Get ready to compete and showcase your skills!
              </p>
              
              <div style="background-color: #f8fafc; padding: 24px; border-radius: 10px; margin: 24px 0; border: 1px solid #e2e8f0;">
                <p style="margin: 0 0 8px 0; font-weight: 700; color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em;">Tournament Schedule</p>
                <p style="margin: 0; color: #0f172a; font-size: 18px; font-weight: 800;">📅 ${tournamentDateStr}</p>
                
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 18px 0;">
                
                <p style="margin: 0 0 10px 0; font-weight: 700; color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em;">Lichess Arena Link</p>
                <a href="${arenaLink}" style="display: inline-block; background-color: #f59e0b; color: #0f172a; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 900; font-size: 15px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.25);">
                  Join Lichess Arena Now →
                </a>
                <p style="margin: 10px 0 0 0; font-size: 12px; color: #64748b; word-break: break-all;">
                  <a href="${arenaLink}" style="color: #2563eb; text-decoration: underline;">${arenaLink}</a>
                </p>
              </div>

              ${additionalNotes ? `
                <div style="background-color: #eff6ff; padding: 18px 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #3b82f6;">
                  <p style="margin: 0; color: #1e40af; font-size: 14px; line-height: 1.5;"><strong>Important Notes:</strong><br>${additionalNotes.replace(/\n/g, '<br>')}</p>
                </div>
              ` : ''}

              <div style="margin: 24px 0;">
                <p style="font-weight: 800; color: #0f172a; margin-bottom: 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.03em;">
                  ⚡ Quick Checklist Before Match Starts:
                </p>
                <ol style="color: #334155; line-height: 1.7; padding-left: 20px; margin: 0; font-size: 14px;">
                  <li>Make sure you have a registered <a href="https://lichess.org/signup" style="color: #2563eb; font-weight: bold;">Lichess account</a>.</li>
                  <li>Log in to your Lichess account and <strong>click the "Join" button</strong> on the arena page.</li>
                  <li>Be in the arena 5-10 minutes prior to start to ensure you are paired in Round 1.</li>
                  <li>Ensure a stable internet connection throughout the event.</li>
                </ol>
              </div>

              <div style="margin-top: 28px; padding: 18px 20px; background-color: #fefce8; border: 1px solid #fef08a; border-radius: 8px; text-align: center;">
                <p style="margin: 0 0 6px 0; font-weight: 800; color: #854d0e; font-size: 14px;">🔥 Level Up Your Tactics! ♟️</p>
                <p style="margin: 0; color: #a16207; font-size: 13px;">Want to sharpen your opening theory and endgame calculations with master coaches?</p>
                <a href="https://${req.headers.host || 'chessmed.com'}/book-free-trial" style="display: inline-block; margin-top: 10px; color: #16a34a; font-weight: bold; text-decoration: underline; font-size: 13.5px;">Book a FREE 30-Min Trial Class →</a>
              </div>

              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;">
              <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
                ChessMed Academy • Official Tournament Operations<br>
                For urgent pairing support, WhatsApp us at +91 94257 82019
              </p>
            </div>
          </div>
        `;

      const mailOptions = {
        from: senderFrom,
        replyTo: getSafeReplyToAddress(),
        to: email,
        subject: isTest ? `[TEST] ${subject}` : subject,
        headers: {
          'X-Priority': '1 (Highest)',
          'X-MSMail-Priority': 'High',
          'Importance': 'High',
          'X-Entity-Ref-ID': `chessmed-reminder-${Date.now()}`,
          'List-Unsubscribe': '<mailto:hello@chessmed.com?subject=Unsubscribe>'
        },
        text: plainText,
        html: htmlBody,
      };

      await transporter.sendMail(mailOptions);
      console.log(`[EMAIL SUCCESS] Sent email to ${email} (Yahoo optimized: ${isYahoo}) using sender ${senderFrom}`);
      res.json({ status: "sent", email, isYahoo, isTest });
    } catch (error: any) {
      console.error("[EMAIL ERROR]", error);
      res.status(500).json({ error: error.message || "Failed to send reminder email" });
    }
  });

  // API Route: Send Batch Tournament Reminders with custom payload support
  app.post("/api/send-batch-reminders", async (req, res) => {
    try {
      const { recipients, tournament, link, dateStr, additionalNotes, customSubject, customText, customHtml } = req.body;
      
      if (!Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({ error: "Recipients array is required and must not be empty" });
      }

      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        return res.status(400).json({ 
          error: "SMTP credentials not configured on server (EMAIL_USER / EMAIL_PASS). Please use Webmail or Mailto fallback." 
        });
      }

      const transporter = await getEmailTransporter();
      const senderFrom = getSenderFromAddress();
      const results: Array<{ email: string; name?: string; status: 'sent' | 'failed'; isYahoo: boolean; error?: string }> = [];

      for (let i = 0; i < recipients.length; i++) {
        const item = recipients[i];
        const email = typeof item === 'string' ? item : item.email;
        if (!email || email.toLowerCase().includes('ganeshtated431')) {
          continue;
        }
        const name = typeof item === 'string' ? 'Chess Champion' : (item.name || 'Chess Champion');
        const isYahoo = /@(yahoo|ymail|rocketmail)\./i.test(email);

        const reminderTitle = tournament || "ChessMed Sunday Grand Rapid Championship";
        const tournamentDateStr = dateStr || "Sunday, October 25, 2026 at 11:00 AM IST";
        const arenaLink = link || "https://lichess.org/tournament/HcugPUZ2";

        const subject = customSubject 
          ? customSubject.replace(/\{name\}/gi, name).replace(/\{tournament\}/gi, reminderTitle)
          : `REMINDER: Upcoming Chess Tournament - ${reminderTitle}`;

        const plainText = customText 
          ? customText.replace(/\{name\}/gi, name).replace(/\{tournament\}/gi, reminderTitle).replace(/\{link\}/gi, arenaLink).replace(/\{date\}/gi, tournamentDateStr)
          : `Tournament Reminder!\n\nHello ${name},\n\nThis is a friendly reminder that the ${reminderTitle} starts on ${tournamentDateStr}.\n\nLichess Arena Link: ${arenaLink}\n\n${additionalNotes ? `Notes: ${additionalNotes}\n\n` : ''}Make sure to login to Lichess and click 'Join' before the start time.\n\nBest regards,\nChessMed Academy`;

        const htmlBody = customHtml 
          ? customHtml.replace(/\{name\}/gi, name).replace(/\{tournament\}/gi, reminderTitle).replace(/\{link\}/gi, arenaLink).replace(/\{date\}/gi, tournamentDateStr)
          : `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
              <div style="background: #0f172a; padding: 28px 20px; text-align: center; border-bottom: 3px solid #f59e0b;">
                <span style="font-size: 34px;">🏆</span>
                <h1 style="color: #ffffff; margin: 4px 0 0 0; font-size: 22px; font-weight: 900; text-transform: uppercase;">Upcoming Tournament Reminder</h1>
                <p style="color: #f59e0b; margin: 4px 0 0 0; font-size: 12px; font-weight: bold; text-transform: uppercase;">ChessMed Grand Arena</p>
              </div>
              <div style="padding: 28px 20px;">
                <p style="font-size: 15px; margin-top: 0;">Hello <strong>${name}</strong>,</p>
                <p style="color: #334155; font-size: 14px;">This is a friendly reminder that you are confirmed for the <strong>${reminderTitle}</strong>!</p>
                
                <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0;">
                  <p style="margin: 0 0 6px 0; font-weight: bold; color: #64748b; font-size: 11px; text-transform: uppercase;">Schedule</p>
                  <p style="margin: 0; color: #0f172a; font-size: 16px; font-weight: 800;">📅 ${tournamentDateStr}</p>
                  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 14px 0;">
                  <p style="margin: 0 0 8px 0; font-weight: bold; color: #64748b; font-size: 11px; text-transform: uppercase;">Lichess Arena Link</p>
                  <a href="${arenaLink}" style="display: inline-block; background-color: #f59e0b; color: #0f172a; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 800; font-size: 14px;">Enter Arena</a>
                </div>

                ${additionalNotes ? `<div style="background: #eff6ff; padding: 14px; border-radius: 6px; margin: 16px 0; color: #1e40af; font-size: 13px;"><strong>Notes:</strong><br>${additionalNotes}</div>` : ''}

                <p style="font-size: 13px; color: #475569;">Join the arena 5-10 minutes early so you are paired automatically. See you on the board!</p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">ChessMed Academy • WhatsApp Support: +91 94257 82019</p>
              </div>
            </div>
          `;

        try {
          const mailOptions = {
            from: senderFrom,
            replyTo: getSafeReplyToAddress(),
            to: email,
            subject: subject,
            headers: {
              'X-Priority': '1 (Highest)',
              'X-MSMail-Priority': 'High',
              'Importance': 'High',
              'X-Entity-Ref-ID': `chessmed-batch-${Date.now()}-${i}`,
              'List-Unsubscribe': '<mailto:hello@chessmed.com?subject=Unsubscribe>'
            },
            text: plainText,
            html: htmlBody
          };

          await transporter.sendMail(mailOptions);
          results.push({ email, name, status: 'sent', isYahoo });
          // Polite delay between dispatches to avoid throttling
          await new Promise(res => setTimeout(res, 250));
        } catch (err: any) {
          results.push({ email, name, status: 'failed', isYahoo, error: err.message || 'Send failed' });
        }
      }

      res.json({
        total: recipients.length,
        sent: results.filter(r => r.status === 'sent').length,
        failed: results.filter(r => r.status === 'failed').length,
        results
      });
    } catch (error: any) {
      console.error("[BATCH EMAIL ERROR]", error);
      res.status(500).json({ error: error.message || "Failed to process batch reminders" });
    }
  });

  // API Route: Sync and store recipients on disk for backend broadcasts
  app.post("/api/sync-recipients", async (req, res) => {
    try {
      const { recipients } = req.body || {};
      if (Array.isArray(recipients) && recipients.length > 0) {
        const filePath = path.join(process.cwd(), "data", "known_recipients.json");
        let existing: any[] = [];
        try {
          if (fs.existsSync(filePath)) {
            existing = JSON.parse(fs.readFileSync(filePath, "utf-8"));
          }
        } catch {}

        const map = new Map();
        existing.forEach(r => map.set(r.email?.toLowerCase().trim(), r));
        recipients.forEach(r => {
          if (r.email) map.set(r.email?.toLowerCase().trim(), r);
        });

        const merged = Array.from(map.values());
        fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), "utf-8");
        return res.json({ success: true, count: merged.length });
      }
      return res.json({ success: false, reason: "No recipients provided" });
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  // API Route: Send Batch Daily Prizes Announcement Email to All Users
  app.post("/api/send-daily-prizes-announcement", async (req, res) => {
    try {
      const { recipients, customSubject } = req.body || {};

      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        return res.status(400).json({ 
          error: "SMTP credentials not configured on server (EMAIL_USER / EMAIL_PASS)." 
        });
      }

      // Check provided list or load from known_recipients.json
      let recipientList = Array.isArray(recipients) && recipients.length > 0 ? recipients : [];
      
      const filePath = path.join(process.cwd(), "data", "known_recipients.json");
      if (recipientList.length > 0) {
        // Persist on disk
        try {
          fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
          fs.writeFileSync(filePath, JSON.stringify(recipientList, null, 2), "utf-8");
        } catch {}
      } else {
        // Fallback to persisted list on disk
        try {
          if (fs.existsSync(filePath)) {
            const saved = JSON.parse(fs.readFileSync(filePath, "utf-8"));
            if (Array.isArray(saved) && saved.length > 0) {
              recipientList = saved;
            }
          }
        } catch {}
      }

      // Default fallback if still empty
      if (recipientList.length === 0) {
        recipientList = [{ email: "hello@chessmed.com", name: "ChessMed Operations" }];
      }

      const transporter = await getEmailTransporter();
      const senderFrom = getSenderFromAddress();
      const results: Array<{ email: string; name?: string; status: 'sent' | 'failed'; error?: string }> = [];

      const subject = customSubject || "🥇 Win Real Medals & 30% Off Courses: ChessMed Daily XP Battle is LIVE!";

      for (let i = 0; i < recipientList.length; i++) {
        const item = recipientList[i];
        const email = typeof item === 'string' ? item : item.email;
        if (!email || email.toLowerCase().includes('ganeshtated431')) {
          continue;
        }
        const name = typeof item === 'string' ? 'Chess Champion' : (item.name || 'Chess Champion');

        const htmlBody = `
          <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.08);">
            <div style="background: linear-gradient(135deg, #090d16 0%, #1e1b4b 60%, #0f172a 100%); padding: 36px 24px; text-align: center; border-bottom: 4px solid #f59e0b;">
              <span style="font-size: 44px; display: inline-block; margin-bottom: 8px;">🥇</span>
              <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 900; letter-spacing: -0.02em; text-transform: uppercase;">Win Real Medals & 30% Off Courses!</h1>
              <p style="color: #f59e0b; margin: 8px 0 0 0; font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;">ChessMed Daily Challenges & Live Leaderboard</p>
            </div>
            
            <div style="padding: 32px 24px;">
              <p style="font-size: 16px; margin-top: 0; color: #0f172a;">Hello <strong>${name}</strong>,</p>
              <p style="color: #334155; font-size: 15px;">
                We have just launched the <strong>Daily XP Challenge Battle</strong> on ChessMed! Every single day, you can now compete for real-world physical prizes and academy coaching discounts.
              </p>

              <!-- Prizes Showcase Cards -->
              <div style="margin: 24px 0;">
                <div style="background: #fffbeb; border: 2px solid #f59e0b; border-radius: 12px; padding: 20px; margin-bottom: 14px;">
                  <div style="color: #b45309; font-size: 11px; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase;">🥇 Highest XP of the Day</div>
                  <h3 style="color: #78350f; font-size: 18px; margin: 4px 0 6px 0; font-weight: 900;">Win a Real Physical Engraved Medal</h3>
                  <p style="color: #92400e; font-size: 13px; margin: 0;">Finish #1 on the Daily XP Leaderboard and ChessMed Academy will dispatch a custom physical medal right to your doorstep!</p>
                </div>

                <div style="background: #ecfdf5; border: 2px solid #10b981; border-radius: 12px; padding: 20px; margin-bottom: 14px;">
                  <div style="color: #047857; font-size: 11px; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase;">🎟️ Ranks #2 to #5 Daily</div>
                  <h3 style="color: #065f46; font-size: 18px; margin: 4px 0 6px 0; font-weight: 900;">Flat 30% OFF Course Discount Coupon</h3>
                  <p style="color: #065f46; font-size: 13px; margin: 0;">Finish in the top 5 to unlock coupon code <strong>CHESSMED30</strong> for flat 30% off all ChessMed 1-on-1 coaching!</p>
                </div>
              </div>

              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="https://chessmed.com/play-zone/leaderboard" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #090d16; padding: 16px 36px; border-radius: 12px; font-weight: 900; font-size: 15px; text-decoration: none; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 6px 20px rgba(245, 158, 11, 0.35);">
                  👉 Play Daily Challenges &amp; Win Medals Now
                </a>
              </div>

              <p style="font-size: 13px; color: #64748b; text-align: center;">
                The leaderboard resets every midnight at 12:00 AM IST. Log in today to claim your daily streak!
              </p>

              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;">
              <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
                ChessMed Academy • Excellence in Online Chess Coaching<br>
                Website: <a href="https://chessmed.com" style="color: #f59e0b; text-decoration: none; font-weight: bold;">chessmed.com</a> • WhatsApp Support: +91 94257 82019
              </p>
            </div>
          </div>
        `;

        const plainText = `Hello ${name}!\n\nWe have just launched the Daily XP Challenge Battle on ChessMed!\n\n🥇 Rank #1: Wins a Real Physical Engraved Medal shipped to your door!\n🎟️ Ranks #2 to #5: Win a Flat 30% OFF Course Discount Coupon (Code: CHESSMED30)!\n\n👉 Join Today's Daily Battle: https://chessmed.com/play-zone/leaderboard\n\nBest regards,\nChessMed Academy Team`;

        try {
          await transporter.sendMail({
            from: senderFrom,
            replyTo: getSafeReplyToAddress(),
            to: email,
            subject: subject,
            text: plainText,
            html: htmlBody,
            headers: {
              'X-Priority': '1 (Highest)',
              'X-MSMail-Priority': 'High',
              'Importance': 'High',
              'X-Entity-Ref-ID': `chessmed-daily-prizes-${Date.now()}-${i}`
            }
          });
          results.push({ email, name, status: 'sent' });
          await new Promise(r => setTimeout(r, 200));
        } catch (err: any) {
          results.push({ email, name, status: 'failed', error: err.message || 'Send error' });
        }
      }

      res.json({
        success: true,
        total: recipientList.length,
        sent: results.filter(r => r.status === 'sent').length,
        failed: results.filter(r => r.status === 'failed').length,
        results
      });
    } catch (error: any) {
      console.error("[DAILY PRIZES BROADCAST ERROR]", error);
      res.status(500).json({ error: error.message || "Failed to broadcast daily prizes email" });
    }
  });

  // Explicit PWA manifest & worker routes with CORS headers for PWABuilder and store packagers
  app.use(['/manifest.webmanifest', '/manifest.json'], (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    const manifestPath = path.join(process.cwd(), 'public', 'manifest.json');
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    if (fs.existsSync(manifestPath)) {
      return res.sendFile(manifestPath);
    }
    const webmanifestPath = path.join(process.cwd(), 'public', 'manifest.webmanifest');
    res.sendFile(webmanifestPath);
  });

  app.use(['/sw.js', '/registerSW.js'], (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    res.setHeader('Cache-Control', 'no-cache');
    // /sw.js is our own file (public/sw-site.js), not the one the build makes: that one showed old copies of the pages.
    const filePath = path.join(process.cwd(), 'dist', req.baseUrl === '/sw.js' ? 'sw-site.js' : 'registerSW.js');
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/javascript');
      return res.sendFile(filePath);
    }
    next();
  });

  // Digital Asset Links for Android TWA / PWA verification
  app.all(['/.well-known/assetlinks.json', '/.well-known/assetlinks'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(204);

    const publicPath = path.resolve(process.cwd(), 'public', '.well-known', 'assetlinks.json');
    if (fs.existsSync(publicPath)) {
      return res.sendFile(publicPath);
    }
    const distPath = path.resolve(process.cwd(), 'dist', '.well-known', 'assetlinks.json');
    if (fs.existsSync(distPath)) {
      return res.sendFile(distPath);
    }
    // Bulletproof fallback so it NEVER serves HTML
    return res.type('application/json').send(
      `[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.chessmed.twa","sha256_cert_fingerprints":["68:EE:43:DD:56:39:A0:5D:47:38:7A:82:9B:38:80:7E:64:F6:31:C4:47:38:10:B4:AD:D9:07:CA:8A:37:E9:9A"]}}]`
    );
  });

  // Reverse proxy Firebase Auth handler (/__/auth/*) to support custom domain authentication without 3rd-party cookie issues
  app.all('/__/auth/*', (req, res) => {
    const targetUrl = `https://chessmed-bb8d2.firebaseapp.com${req.originalUrl}`;
    const parsedUrl = new URL(targetUrl);
    
    const headers: Record<string, string | string[] | undefined> = { ...req.headers };
    headers['host'] = 'chessmed-bb8d2.firebaseapp.com';
    delete headers['content-length'];

    const proxyReq = https.request(
      parsedUrl,
      {
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      console.error('Firebase Auth proxy error:', err);
      res.status(502).send('Auth handler gateway error');
    });

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      req.pipe(proxyReq);
    } else {
      proxyReq.end();
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    // Never serve archives or source files from the public folder (they once held a copy of the source code).
    app.use((req, res, next) => {
      if (/\.(zip|rar|7z|tar|gz|env|map|keystore|jks|pem)$/i.test(req.path) || /chessmed-(source|code)/i.test(req.path)) {
        return res.status(404).send("Not found");
      }
      next();
    });
    app.use(express.static(distPath, { dotfiles: "allow", index: false }));
    // ---- SEO: per-page <head> tags, a crawler-visible summary, and real 404s (production only) ----
    const SITE = "https://chessmed.com";
    type PageMeta = { title: string; description: string; h1?: string; noindex?: boolean; canonical?: string; body?: string[]; sections?: [string, string][] };
    const PAGE_META: Record<string, PageMeta> = {
      "/": { title: "ChessMed Academy | Elite Online Chess Coaching For Kids & Adults", description: "Learn chess with FIDE certified masters: live 1-on-1 online classes for kids & adults, a free chess app, daily puzzles and weekly tournaments with prizes.", h1: "Online Chess Coaching for Kids & Adults",
        body: ["ChessMed Academy teaches chess online to kids and adults with live 1-on-1 classes (25 or 50 minutes) from FIDE rated coaches. Book a free 30-minute trial class to start.", "Kids can also learn for free with the ChessMed Learn course, play chess games and puzzles in the Playzone to earn XP and titles, and play weekly online chess tournaments to win prizes and certificates."],
        sections: [
          ["1-on-1 Online Chess Classes", "Live classes of 25 or 50 minutes with FIDE rated coaches, planned for your child's level, from first moves to tournament play."],
          ["Free Chess App for Kids", "The ChessMed app teaches chess step by step with animal teachers, story lessons, puzzles and friendly bots, in English and Hindi."],
          ["Weekly Online Chess Tournaments", "Kids play rated-style online tournaments from home and win prizes and certificates."],
          ["Daily Chess Puzzles and Quiz", "A new chess quiz and puzzles every day in the Playzone, with XP, streaks and titles from CM to Super GM."],
        ] },
      "/about": { title: "About ChessMed Academy | FIDE Certified Online Chess Coaching", description: "Learn about ChessMed Academy's 10+ years of chess excellence, global FIDE grandmasters & coaches, and proven methodology for developing junior champions.", h1: "About ChessMed Academy" },
      "/foundation": { title: "Beginner Chess Classes for Kids Ages 5-8 | Foundation Program | ChessMed", description: "Introduce your young child to chess with ChessMed's Foundation program. 1-on-1 gamified chess lessons fostering focus, cognitive reasoning, and pattern recognition.", h1: "Beginner Chess Classes for Kids Ages 5-8" },
      "/online-chess-classes-for-kids": { title: "Online Chess Classes for Kids | 1-on-1 Live Coaching | ChessMed Academy", description: "Live 1-on-1 online chess classes for kids from age 5. Beginner to advanced, flexible timings around school, from ₹3,200/month. Book a free 30-minute trial class.", h1: "Online Chess Classes for Kids",
        body: ["Live 1-on-1 online chess classes for kids from age 5, with sessions of 25 or 50 minutes at times that fit around school. Every class is planned for your child’s level, from complete beginner to tournament player.", "Book a free 30-minute trial class to meet a coach and get a learning plan."] },
      "/privacy-policy": { title: "Privacy Policy | ChessMed Academy", description: "How ChessMed Academy collects, uses and protects personal information, including children's data, on chessmed.com and the ChessMed app.", h1: "Privacy Policy" },
      "/delete-account": { title: "Delete Your Account | ChessMed Academy", description: "How to delete your ChessMed account and the data linked to it, from the website or the ChessMed app.", h1: "Delete Your ChessMed Account" },
      "/rewards-rules": { title: "XP Rewards Rules | ChessMed Academy", description: "How ChessMed XP is earned and used to earn virtual titles like CM, FM, IM, GM and Super GM. XP cannot be bought.", h1: "XP Rewards Rules" },
      "/pricing": { title: "Chess Coaching Fees & Plans | 1-on-1 Packages | ChessMed Academy", description: "Affordable and transparent online chess coaching fee plans for kids and adults. 1-on-1 personalized sessions, tactical assessments, and grandmaster curriculum.", h1: "Chess Coaching Fees & Plans" },
      "/book-free-trial": { title: "Book a Free 1-on-1 Chess Demo Class | ChessMed Academy", description: "Book a free 30-minute 1-on-1 chess trial session for your child with our FIDE-rated coaches. Professional skill level assessment and customized learning roadmap.", h1: "Book a Free Chess Trial Class" },
      "/free-trial": { title: "Book a Free 1-on-1 Chess Demo Class | ChessMed Academy", description: "Book a free 30-minute 1-on-1 chess trial session for your child with our FIDE-rated coaches. Professional skill level assessment and customized learning roadmap.", h1: "Book a Free Chess Trial Class", canonical: "/book-free-trial" },
      "/student-achievements": { title: "Student Achievements & FIDE Ratings | Hall of Fame | ChessMed", description: "Discover the milestones and tournament victories of ChessMed Academy students. Over 450+ tournament wins, +320 avg ELO gain, and international podium finishes.", h1: "Student Achievements" },
      "/faq": { title: "Frequently Asked Questions (FAQ) | ChessMed Academy", description: "Find answers to common questions about online chess classes for kids, 1-on-1 coaching, free trial sessions, age recommendations, and platform tools.", h1: "Frequently Asked Questions" },
      "/contact": { title: "Contact ChessMed Academy | Support & Coach Inquiries", description: "Contact ChessMed Academy support for enrollment inquiries, tournament assistance, and curriculum advice. Available via WhatsApp, Email, and Phone.", h1: "Contact ChessMed Academy" },
      "/blog": { title: "Chess Strategy, Openings & Training Blog | ChessMed Academy", description: "Read expert articles on chess opening preparation, tournament psychology, tactical calculation, and cognitive benefits of chess for children.", h1: "ChessMed Blog" },
      "/tournament-registration": { title: "Online Chess Tournament Registration | ChessMed Academy", description: "Register for ChessMed Academy's online chess tournaments for kids and adults, with trophies, medals and certificates for top finishers.", h1: "Online Chess Tournament Registration",
        body: ["Register for ChessMed online chess tournaments for kids and adults. Games are played online from home, and top finishers win prizes and certificates."] },
      "/play-zone": { title: "Chess Play Zone | Daily Tactical Quiz, Trivia & Global Leaderboard", description: "Test your chess tactics with daily puzzles, chess player guessing games, interactive trivia, and climb the international ChessMed global leaderboard.", h1: "Chess Play Zone",
        body: ["Free chess games for kids: play real chess against five animal bots, solve puzzles, race the clock in Puzzle Storm, answer the Daily Quiz, guess the chess legend, and play Chess Trivia, Knight Coin Rush and Square Sprint.", "Every game earns XP. XP unlocks titles like CM, FM, IM, GM and Super GM, and keeps your daily streak alive."] },
      "/play-zone/puzzles": { title: "Tactical Chess Puzzles | ChessMed", description: "Solve tactical chess puzzles with interactive hints, resets, and unlimited practice.", h1: "Tactical Chess Puzzles" },
      "/play-zone/storm": { title: "Puzzle Storm - Fast-Paced Chess Tactical Sprint | ChessMed", description: "Solve as many tactical chess puzzles as you can in 3 minutes! Beat your high score, build combos, and climb the ChessMed Arena leaderboards.", h1: "Puzzle Storm" },
      "/storm": { title: "Puzzle Storm - Fast-Paced Chess Tactical Sprint | ChessMed", description: "Solve as many tactical chess puzzles as you can in 3 minutes! Beat your high score, build combos, and climb the ChessMed Arena leaderboards.", h1: "Puzzle Storm", canonical: "/play-zone/storm" },
      "/play-zone/quiz": { title: "Daily Tactical Chess Quiz | Earn XP & Badges | ChessMed", description: "Challenge yourself with today's daily chess quiz. Solve interactive openings, history, and tactics questions to earn XP and level up your chess ranking.", h1: "Daily Chess Quiz" },
      "/play-zone/leaderboard": { title: "ChessMed XP Leaderboards | Global & Daily Challenge", description: "Check your live XP rankings on ChessMed. Compete in Global and Daily Challenge leaderboards to rank among all registered chess players and earn the Daily Champion badge.", h1: "ChessMed Leaderboards" },
      // App features on the website (website-match Phase 2). Keep in step with src/web/WebSeo.tsx.
      "/learn": { title: "Learn Chess Step by Step | Free Course for Kids | ChessMed", description: "A free chess course for kids and beginners: 7 levels from the pieces to checkmate, forks, pins and skewers, with story films, talking animal teachers in English and Hindi, practice puzzles and level certificates.", h1: "Learn Chess Step by Step",
        body: ["A free, step-by-step chess course for kids and complete beginners. Friendly animal teachers explain every idea out loud in English or Hindi, with short story films, interactive boards, practice puzzles and a certificate at the end of every level.", "Levels go from how the pieces move to check, checkmate in one, and tactics like forks, pins, skewers, discovered attacks and double checks."] },
      "/play-zone/basics": { title: "Chess Basics: How the Pieces Move | ChessMed", description: "Learn how every chess piece moves with short, friendly lessons: Rook, Bishop, Queen, King, Knight, Pawn and capturing. Free for kids and beginners.", h1: "Chess Basics" },
      "/play-zone/arena": { title: "Play Chess Against Animal Bots | Free | ChessMed", description: "Play real chess online for free against five friendly animal bots, from Bunny to Lion. Beat each one to earn its badge and unlock the next.", h1: "Play Chess Against Animal Bots" },
      "/play": { title: "Play Chess Against Animal Bots | Free | ChessMed", description: "Play real chess online for free against five friendly animal bots, from Bunny to Lion.", h1: "Play Chess Against Animal Bots", canonical: "/play-zone/arena" },
      "/play-zone/tactics": { title: "Tactical Chess Puzzles | ChessMed", description: "Solve tactical chess puzzles with interactive hints, resets, and unlimited practice.", h1: "Tactical Chess Puzzles", canonical: "/play-zone/puzzles" },
      "/play-zone/trivia": { title: "Chess Trivia Game | Free | ChessMed", description: "Answer fun chess trivia questions about players, history and rules, and earn XP for every right answer. Free to play.", h1: "Chess Trivia" },
      "/play-zone/guess-player": { title: "Guess the Chess Player | Free Game | ChessMed", description: "Can you name the chess legend from the clues? A free guessing game about famous chess players. Earn XP for every right guess.", h1: "Guess the Chess Player" },
      "/play-zone/coin-rush": { title: "Knight Coin Rush | Chess Knight Puzzle Game | ChessMed", description: "Leap the knight through mazes, grab every coin and reach the castle gate. A free game that teaches how the knight moves.", h1: "Knight Coin Rush" },
      "/play-zone/square-sprint": { title: "Square Sprint | Learn the Chessboard Squares | ChessMed", description: "Learn the names of the chessboard squares: tap the square the Eagle calls out before time runs out. Free to play.", h1: "Square Sprint" },
      "/play-zone/leaderboard/hall-of-fame": { title: "Hall of Fame | Titled Players | ChessMed", description: "The ChessMed players who earned titles like CM, FM, IM, GM and Super GM by earning XP.", h1: "Hall of Fame" },
      "/puzzle-tournament": { title: "Online Chess Puzzle Tournament for Kids | Win Prizes | ChessMed", description: "Join the ChessMed online Puzzle Tournament: solve chess puzzles against the clock, climb the live leaderboard and win prizes and certificates. Open to kids and beginners.", h1: "ChessMed Puzzle Tournament",
        body: ["Solve chess puzzles against the clock in an online tournament made for kids and beginners. Every correct answer moves you up the live leaderboard, and the top players win prizes and certificates.", "Register online, play from home, and download your certificate after the event."] },
      "/play-zone/puzzle-tournament": { title: "Online Chess Puzzle Tournament for Kids | Win Prizes | ChessMed", description: "Join the ChessMed online Puzzle Tournament: solve chess puzzles against the clock, climb the live leaderboard and win prizes and certificates.", h1: "ChessMed Puzzle Tournament", canonical: "/puzzle-tournament" },
      "/certificates": { title: "Chess Tournament Certificates | Search & Download | ChessMed Academy", description: "Find and download your ChessMed tournament certificate by player name, or check that a ChessMed certificate is genuine.", h1: "ChessMed Certificates" },
      "/play-zone/verify": { title: "Verify a ChessMed Certificate | ChessMed Academy", description: "Check that a ChessMed certificate is genuine using its certificate ID.", h1: "Verify a ChessMed Certificate" },
      "/rewards": { title: "XP Titles | ChessMed PlayZone", description: "Earn XP by solving puzzles and playing chess. Titles like CM, FM, IM, GM and Super GM unlock when your XP reaches them and show before your name.", h1: "XP Titles" },
    };
    // Keep in sync with src/data/blogArticles.ts
    const BLOG_META: Record<string, PageMeta> = {
      "best-age-to-start-chess": { title: "Best Age to Start Chess: Is Your Child Ready? | ChessMed", description: "Most kids are ready for chess between 4 and 7. Signs your child is ready, how long lessons should be at each age, and how parents can make chess fun.", h1: "Best Age to Start Chess: Is Your Child Ready?" },
      "how-to-get-fide-rating-india": { title: "How to Get Your First FIDE Rating in India (Step-by-Step) | ChessMed Academy", description: "How to get a FIDE rating in India: AICF registration, FIDE ID, choosing rated tournaments, the 5-game rule, the 1400 rating floor and tips for your first rated event.", h1: "How to Get Your First FIDE Rating in India" },
      "online-vs-offline-chess-classes-for-kids": { title: "Online vs Offline Chess Classes for Kids: Which Is Better? | ChessMed Academy", description: "Online vs offline chess classes for children compared: 1-on-1 attention, cost, travel, coach choice, screen time and how to combine both for the best results.", h1: "Online vs Offline Chess Classes for Kids" },
      "effective-openings-2026": { title: "Best Chess Openings for Beginners (2026): 5 Easy Picks | ChessMed", description: "The 5 best chess openings for beginners and kids: Italian, Scotch, Queen's Gambit, London and Caro-Kann, with first moves, plans and traps to avoid.", h1: "Best Chess Openings for Beginners (2026): 5 Easy Picks" },
      "chess-cognitive-focus": { title: "Does Chess Improve Focus in Children Aged 5-10? What the Research Says | ChessMed Academy", description: "An honest look at chess and children's concentration: what studies show about chess and academic skills, and the practical habits chess builds in kids aged 5-10.", h1: "Does Chess Improve Focus in Children Aged 5-10?" },
      "tournament-prep-secrets": { title: "How to Prepare for Your First FIDE-Rated Chess Tournament | ChessMed Academy", description: "A practical guide to your first FIDE-rated chess tournament: registration, scoresheets, touch-move, clock use, phones, food, sleep and handling nerves.", h1: "How to Prepare for Your First FIDE-Rated Chess Tournament" },
      "psychology-of-patience": { title: "Patience in Chess: Why Quiet Moves Win Games | ChessMed", description: "Why patient, quiet moves beat rushed attacks, plus a simple 3-step blunder check that kids and adults can use in every chess game.", h1: "Patience in Chess: Why Quiet Moves Win Games" },
    };
    // Every route in src/App.tsx. Unknown paths get a real 404 status.
    const KNOWN_PATHS = new Set([
      "/", "/about", "/programs", "/personal-coaching", "/group-classes", "/school-programs", "/tournament-training",
      "/student-achievements", "/testimonials", "/pricing", "/blog", "/contact", "/book-free-trial", "/free-trial", "/faq",
      "/careers", "/tournament-registration", "/tournament-admin", "/admin", "/tournament/admin", "/certificates", "/foundation",
      "/puzzle-tournament", "/learn", "/learn/basics", "/play-zone", "/play-zone/basics", "/play-zone/puzzles", "/play-zone/tactics",
      "/online-chess-classes-for-kids",
      "/privacy-policy",
      "/delete-account",
      "/rewards-rules",
      "/play-zone/puzzle-tournament", "/play-zone/storm", "/storm", "/play-zone/quiz", "/play-zone/trivia", "/play-zone/guess-player",
      "/play-zone/coin-rush", "/play-zone/leaderboard", "/play-zone/verify", "/play-zone/admin", "/shop", "/rewards", "/play/shop",
      "/play-zone/shop", "/play", "/play-zone/arena",
      // App features on the website (website-match Phase 2)
      "/home", "/me", "/me/badges", "/me/details", "/me/refer", "/me/certificates", "/me/verify", "/more/badges", "/profile",
      "/play-zone/square-sprint", "/play-zone/leaderboard/hall-of-fame", "/ranks", "/playzone", "/playzone/bots",
    ]);
    const DYNAMIC_PATHS = [/^\/play\/[^/]+$/, /^\/play-zone\/play\/[^/]+$/, /^\/learn\/[a-z0-9-]+$/, /^\/playzone\/[a-z0-9-]+$/, /^\/tournament\/[\w-]+$/];
    const NOINDEX_PATHS = [/^\/(tournament-)?admin$/, /^\/tournament\/[\w-]+$/, /^\/play-zone\/admin$/, /^\/play\/[^/]+$/, /^\/play-zone\/play\/[^/]+$/,
      // Private pages (a player's own dashboard / profile) and short addresses that only redirect
      /^\/(home|me|more)(\/|$)/, /^\/profile$/, /^\/ranks$/, /^\/playzone(\/|$)/];

    const CRAWLER_LINKS: [string, string][] = [
      ["/", "ChessMed Academy home"], ["/learn", "Free chess course for kids"], ["/play-zone", "Free chess games (Playzone)"],
      ["/play-zone/arena", "Play chess against animal bots"], ["/play-zone/puzzles", "Chess puzzles"],
      ["/tournament-registration", "Online chess tournaments"], ["/puzzle-tournament", "Puzzle Tournament"],
      ["/online-chess-classes-for-kids", "Online chess classes for kids"], ["/pricing", "Coaching fees"],
      ["/book-free-trial", "Book a free trial class"], ["/certificates", "Certificates"], ["/blog", "Chess blog"],
      ["/faq", "FAQ"], ["/about", "About ChessMed"], ["/contact", "Contact"],
    ];
    /** Per-page JSON-LD (the site-wide Organization + WebSite block is in index.html; the FAQ page adds its own). */
    const structuredData = (urlPath: string, meta: PageMeta, canonical: string): object[] => {
      const T = "\u0040type", C = "\u0040context", S = "https://schema.org";
      const orgRef = { ["\u0040id"]: `${SITE}/#organization` };
      const out: object[] = [];
      if (urlPath !== "/" && meta.h1) {
        const items: object[] = [{ [T]: "ListItem", position: 1, name: "Home", item: `${SITE}/` }];
        if (urlPath.startsWith("/blog/")) items.push({ [T]: "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` });
        else if (urlPath.startsWith("/play-zone/") && urlPath !== "/play-zone/puzzle-tournament") items.push({ [T]: "ListItem", position: 2, name: "Playzone", item: `${SITE}/play-zone` });
        items.push({ [T]: "ListItem", position: items.length + 1, name: meta.h1, item: canonical });
        out.push({ [C]: S, [T]: "BreadcrumbList", itemListElement: items });
      }
      if (urlPath === "/learn") {
        out.push({ [C]: S, [T]: "Course", name: "Learn Chess Step by Step", description: meta.description,
          provider: { [T]: "Organization", name: "ChessMed Academy", sameAs: `${SITE}/` }, inLanguage: ["en", "hi"],
          educationalLevel: "Beginner", isAccessibleForFree: true,
          offers: { [T]: "Offer", price: 0, priceCurrency: "INR", category: "Free" },
          hasCourseInstance: { [T]: "CourseInstance", courseMode: "online", courseWorkload: "PT10M" } });
      }
      if (urlPath.startsWith("/blog/")) {
        out.push({ [C]: S, [T]: "BlogPosting", headline: meta.h1 || meta.title, description: meta.description,
          mainEntityOfPage: canonical, image: `${SITE}/og-image.jpg`, author: orgRef, publisher: orgRef, inLanguage: "en" });
      }
      return out;
    };
    const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    let indexHtmlCache: string | null = null;
    const getIndexHtml = () => (indexHtmlCache ??= fs.readFileSync(path.join(distPath, "index.html"), "utf8"));

    const renderHtml = (urlPath: string, meta: PageMeta | undefined, noindex: boolean) => {
      let html = getIndexHtml();
      const canonical = SITE + (meta?.canonical ?? urlPath);
      const setMeta = (attr: string, key: string, value: string) => {
        const re = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`, "i");
        html = html.replace(re, `$1${escapeHtml(value)}$2`);
      };
      html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${canonical}$2`);
      setMeta("property", "og:url", canonical);
      setMeta("property", "twitter:url", canonical);
      if (meta) {
        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
        setMeta("name", "description", meta.description);
        setMeta("property", "og:title", meta.title);
        setMeta("property", "og:description", meta.description);
        setMeta("property", "twitter:title", meta.title);
        setMeta("property", "twitter:description", meta.description);
        if (meta.h1) {
          // Plain summary for crawlers; React replaces it as soon as the app loads. The links help crawlers that
          // do not run JavaScript find every main page.
          const paras = [meta.description, ...(meta.body || [])].map((p) => `<p>${escapeHtml(p)}</p>`).join("")
            + (meta.sections || []).map(([h, p]) => `<h2 style="color:#e2e8f0">${escapeHtml(h)}</h2><p>${escapeHtml(p)}</p>`).join("");
          const nav = CRAWLER_LINKS.filter(([href]) => href !== urlPath)
            .map(([href, label]) => `<li><a href="${href}" style="color:#22c55e">${escapeHtml(label)}</a></li>`).join("");
          html = html.replace(
            /<div id="root"><\/div>/,
            `<div id="root"><div style="max-width:760px;margin:0 auto;padding:140px 20px;color:#94a3b8;font-family:system-ui,sans-serif"><h1 style="color:#fff">${escapeHtml(meta.h1)}</h1>${paras}<nav aria-label="ChessMed"><ul>${nav}</ul></nav></div></div>`
          );
        }
        if (!noindex) {
          const ld = structuredData(urlPath, meta, canonical);
          if (ld.length) html = html.replace("</head>", ld.map((o) => `<script type="application/ld+json" data-server-schema="true">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("") + "</head>");
        }
      }
      if (noindex) {
        if (/<meta\s+name="robots"/i.test(html)) setMeta("name", "robots", "noindex, nofollow");
        else html = html.replace("</head>", '<meta name="robots" content="noindex, nofollow" /></head>');
      }
      return html;
    };

    // Old placeholder pages (only a heading, no content) send visitors and search engines to the real page.
    const REDIRECTS: Record<string, string> = {
      "/programs": "/online-chess-classes-for-kids", "/personal-coaching": "/online-chess-classes-for-kids",
      "/tournament-training": "/online-chess-classes-for-kids", "/school-programs": "/contact",
      "/testimonials": "/", "/careers": "/contact", "/group-classes": "/online-chess-classes-for-kids",
    };
    app.get(Object.keys(REDIRECTS), (req, res) => res.redirect(301, REDIRECTS[req.path.replace(/\/+$/, "")] || "/"));

    // A tournament link pasted with something stuck to its end (a comma, a star, a bracket) still opens.
    app.get(/^\/tournament\/([A-Za-z0-9]{20})[^A-Za-z0-9].*$/i, (req, res) => res.redirect(302, `/tournament/${req.params[0]}`));

    app.get("*", (req, res) => {
      const urlPath = req.path.replace(/\/+$/, "") || "/";
      let status = 200;
      let meta: PageMeta | undefined;
      if (urlPath.startsWith("/blog/")) {
        meta = BLOG_META[urlPath.slice("/blog/".length)];
        if (!meta) status = 404;
      } else if (PAGE_META[urlPath]) {
        meta = PAGE_META[urlPath];
      } else if (!KNOWN_PATHS.has(urlPath) && !DYNAMIC_PATHS.some((r) => r.test(urlPath))) {
        status = 404;
      }
      if (status === 404) meta = { title: "Page not found | ChessMed Academy", description: "This page does not exist." };
      const noindex = status === 404 || NOINDEX_PATHS.some((r) => r.test(urlPath));
      try {
        res.status(status).type("html").send(renderHtml(urlPath, meta, noindex));
      } catch (err) {
        console.error("[SEO RENDER ERROR]", err);
        res.sendFile(path.join(distPath, "index.html"));
      }
    });
  }

  const startListening = (port: number, retries = 5) => {
    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${port}`);
    });

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE' && retries > 0) {
        console.warn(`Port ${port} in use, waiting 1s for port release (${retries} retries left)...`);
        setTimeout(() => {
          startListening(port, retries - 1);
        }, 1000);
      } else {
        console.error('Server network error:', err);
      }
    });
  };

  startListening(PORT);
}

process.on('unhandledRejection', (reason, promise) => {
  console.warn('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

startServer();
