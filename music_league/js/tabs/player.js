/**
 * tabs/player.js — 👤 Player Profile tab
 *
 * Renders a full profile for a selected player:
 *   - Summary stat tiles (points, rounds and participation ratios, avg, wins, podium, zeros, votes given)
 *   - Points-over-time line chart
 *   - Submissions table
 *   - Biggest fans (who voted for them most)
 *   - Voting behaviour (who they voted for most)
 */

import {
  pointsPerSubmission, nameMap, leagueStandings,
  submissionTimingStats, voteTimingStats,
} from '../data.js';

import {
  el, sectionHeader, sectionCaption, divider,
  metricTile, makeLineChart, htmlTable, expander,
} from '../charts.js';

// ── Public entry point ────────────────────────────────────────────────────

export function renderPlayer(container, data) {
  const names = nameMap(data.competitors);

  // Sort all players alphabetically by display name
  const playerList = [...names.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (playerList.length === 0) {
    container.appendChild(el('p', 'banner banner-info', 'No players found.'));
    return;
  }

  // ── Header + player selector ────────────────────────────────────────────
  container.appendChild(sectionHeader('Player Profile'));

  const ctrlRow = el('div', 'panel-control-row');
  const lbl = el('span', 'panel-label', 'Select player: ');
  ctrlRow.appendChild(lbl);

  const sel = document.createElement('select');
  sel.className = 'sidebar-select';
  sel.style.width = 'auto';
  sel.style.display = 'inline-block';
  sel.style.minWidth = '200px';
  playerList.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.textContent = p.name;
    sel.appendChild(opt);
  });
  ctrlRow.appendChild(sel);
  container.appendChild(ctrlRow);
  container.appendChild(divider());

  // ── Profile area (re-rendered on player change) ─────────────────────────
  const profileWrap = el('div');
  container.appendChild(profileWrap);

  function renderProfile(playerName) {
    profileWrap.innerHTML = '';
    buildProfile(profileWrap, data, playerName, names);
  }

  sel.addEventListener('change', () => renderProfile(sel.value));
  renderProfile(playerList[0].name);
}

// ── Profile builder ───────────────────────────────────────────────────────

function buildProfile(container, data, playerName, names) {
  const invMap   = new Map([...names.entries()].map(([k, v]) => [v, k]));
  const playerId = invMap.get(playerName);
  if (!playerId) return;

  const pps    = pointsPerSubmission(data.submissions, data.votes);
  const mySubs = pps.filter(p => p['Submitter ID'] === playerId);

  // ── Round-level stats ────────────────────────────────────────────────────
  const totalPtsReceived = mySubs.reduce((s, p) => s + p.TotalPoints, 0);
  const avgPts = mySubs.length
    ? Math.round((totalPtsReceived / mySubs.length) * 100) / 100
    : 0;
  const zeroPtRounds = mySubs.filter(p => p.TotalPoints === 0).length;

  // Wins & podium
  const byRound = new Map();
  pps.forEach(p => {
    if (!byRound.has(p['Round ID'])) byRound.set(p['Round ID'], []);
    byRound.get(p['Round ID']).push(p);
  });
  let roundWins = 0;
  let podiumAppearances = 0;
  for (const entries of byRound.values()) {
    const sorted = [...entries].sort((a, b) => b.TotalPoints - a.TotalPoints);
    const rank = sorted.findIndex(p => p['Submitter ID'] === playerId);
    if (rank === 0) roundWins++;
    if (rank >= 0 && rank < 3) podiumAppearances++;
  }

  // ── Personal bests ───────────────────────────────────────────────────────
  const roundNameById  = new Map(data.rounds.map(r => [r.ID, r.Name]));
  const roundToLeague  = new Map();
  if (data.leagueRounds && data.leagueNames) {
    data.leagueRounds.forEach((lrounds, i) => {
      const lname = data.leagueNames[i] || `League ${i + 1}`;
      lrounds.forEach(r => roundToLeague.set(r.ID, lname));
    });
  }

  // Best single-round placement
  let bestRound = null;
  for (const [roundId, entries] of byRound) {
    const sorted = [...entries].sort((a, b) => b.TotalPoints - a.TotalPoints);
    const rank   = sorted.findIndex(p => p['Submitter ID'] === playerId);
    if (rank < 0) continue;
    const pts = sorted[rank].TotalPoints;
    if (!bestRound || rank < bestRound.rank || (rank === bestRound.rank && pts > bestRound.pts)) {
      bestRound = {
        rank,
        pts,
        roundName:  roundNameById.get(roundId)  || roundId,
        leagueName: roundToLeague.get(roundId) || '',
      };
    }
  }

  // Best overall league placement
  let bestLeague = null;
  if (data.leagueRounds && data.leagueNames) {
    data.leagueRounds.forEach((lrounds, i) => {
      const lname        = data.leagueNames[i] || `League ${i + 1}`;
      const leagueRoundIds = new Set(lrounds.map(r => r.ID));
      const leaguePps    = pps.filter(p => leagueRoundIds.has(p['Round ID']));
      if (!leaguePps.some(p => p['Submitter ID'] === playerId)) return;
      const standings = leagueStandings(data, leagueRoundIds);
      const rank   = standings.findIndex(s => s.id === playerId);
      if (rank < 0) return;
      const pts = standings[rank].points;
      if (!bestLeague || rank < bestLeague.rank || (rank === bestLeague.rank && pts > bestLeague.pts)) {
        bestLeague = { rank, pts, leagueName: lname };
      }
    });
  }

  // ── Voting stats ─────────────────────────────────────────────────────────
  const myVotes = data.votes.filter(
    v => v['Voter ID'] === playerId && Number(v.Points) > 0
  );
  const totalPtsGiven   = myVotes.reduce((s, v) => s + Number(v.Points), 0);
  const roundsVotedIn   = new Set(myVotes.map(v => v['Round ID'])).size;

  // ── Pre-compute timing stats ──────────────────────────────────────────────
  const subStats  = submissionTimingStats(data);
  const voteStats = voteTimingStats(data);
  const mySub     = subStats.find(s => s.player_name === playerName);
  const myVote    = voteStats.find(s => s.player_name === playerName);

  function fmtH(h) {
    if (h == null) return '—';
    const hrs  = Math.floor(Math.abs(h));
    const mins = Math.round((Math.abs(h) - hrs) * 60);
    const sign = h < 0 ? '-' : '';
    if (hrs === 0) return `${sign}${mins}m`;
    return mins > 0 ? `${sign}${hrs}h ${mins}m` : `${sign}${hrs}h`;
  }

  function finishCard(label, result) {
    if (!result) return metricTile(label, '—');
    const card = el('div', 'finish-card');
    const place = result.rank + 1;
    const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
    const ordinal = new Intl.PluralRules('en', { type: 'ordinal' }).select(place);
    const league = result.leagueName?.replace(/^(t5|uk|us)_league(\d+)$/i,
      (_, group, number) => group.toUpperCase() + ' League ' + number);
    const context = [result.roundName, league].filter(Boolean).join(' · ');
    const disc = el('span', 'award-disc');
    disc.setAttribute('aria-hidden', 'true');
    card.dataset.place = place;
    card.append(disc, el('h4', '', label), el('strong', '', place + suffix[ordinal]),
      el('b', '', result.pts.toLocaleString() + ' pts'), el('p', '', context));
    return card;
  }

  function participationTile(label, count) {
    const tile = metricTile(label, count);
    const total = data.rounds.length;
    const percentage = total ? ` (${(count / total * 100).toFixed(1)}%)` : '';
    if (total) {
      const meter = el('div', 'participation-meter');
      meter.style.setProperty('--filled', Math.min(count / total, 1) * 100 + '%');
      if (total > 25) meter.classList.add('continuous');
      else meter.style.setProperty('--rounds', total);
      tile.append(meter);
    }
    tile.append(el('div', 'metric-detail', `${count} / ${total} rounds${percentage}`));
    return tile;
  }

  const summary = el('div', 'player-summary');
  const bests = el('div', 'player-bests');
  bests.append(finishCard('Best League Finish', bestLeague), finishCard('Best Round Finish', bestRound),
    metricTile('Total Points Received', totalPtsReceived.toLocaleString()));

  const participation = el('div', 'player-participation');
  participation.append(participationTile('Rounds Submitted', mySubs.length),
    participationTile('Rounds Voted In', roundsVotedIn));

  const stats = el('div', 'player-stats');
  stats.append(
    metricTile('Avg Points / Round', avgPts),
    metricTile('Round Wins', roundWins),
    metricTile('Podium (Top 3)', podiumAppearances),
    metricTile('Zero-Point Rounds', zeroPtRounds),
    metricTile('Total Points Given', totalPtsGiven.toLocaleString()),
    metricTile('Avg Before Deadline', fmtH(mySub?.avg_hours_before_deadline)),
    metricTile('Earliest Submission', fmtH(mySub?.max_hours_before_deadline)),
    metricTile('Latest Submission', fmtH(mySub?.min_hours_before_deadline),
      mySub?.min_hours_before_deadline === 0 ? 'Last to Submit' : null),
    metricTile('Avg After Playlist', fmtH(myVote?.avg_hours_after_playlist)),
    metricTile('Fastest Vote', fmtH(myVote?.min_hours_after_playlist))
  );
  summary.append(bests, participation, stats);
  container.append(summary, divider());


  // ── Points over time ─────────────────────────────────────────────────────
  if (mySubs.length > 1) {
    const roundName = new Map(data.rounds.map(r => [r.ID, r.Name]));
    const roundsOrdered = [...data.rounds]
      .sort((a, b) => new Date(a.Created) - new Date(b.Created))
      .map(r => r.Name);

    const roundPtsMap = new Map(
      mySubs.map(p => [roundName.get(p['Round ID']) || p['Round ID'], p.TotalPoints])
    );
    const timeLabels = roundsOrdered.filter(n => roundPtsMap.has(n));

    if (timeLabels.length > 1) {
      container.appendChild(sectionHeader('Points Over Time'));
      makeLineChart(
        container,
        timeLabels,
        [{ player: playerName, rounds: timeLabels.map(n => ({ round: n, points: roundPtsMap.get(n) })) }],
        { height: 280 }
      );
      container.appendChild(divider());
    }
  }

  // ── Submissions table ────────────────────────────────────────────────────
  container.appendChild(sectionHeader('Submissions'));
  const roundNameMap = new Map(data.rounds.map(r => [r.ID, r.Name]));
  const subRows = mySubs
    .map(p => ({
      Title:  p.Title || '',
      'Artist(s)': p['Artist(s)'] || '',
      Round:  roundNameMap.get(p['Round ID']) || p['Round ID'],
      Points: p.TotalPoints,
    }))
    .sort((a, b) => b.Points - a.Points);

  container.appendChild(
    expander('Open Table View', htmlTable(['Title', 'Artist(s)', 'Round', 'Points'], subRows))
  );
}
