/** chessmed.com/tournament/…: the app's tournament screens inside the website's frame. */
import React from 'react';
import TournamentScreen from '../shared/tournament/TournamentScreen';
import './tournament.css';

export default function TournamentPage() {
  return <div className="tour-web"><TournamentScreen /></div>;
}
