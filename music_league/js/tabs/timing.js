/**
 * tabs/timing.js — ⏱️ Timing tab
 */

import {
  submissionTimingStats, voteTimingStats,
  timingPerRound,
} from '../data.js';

import {
  el, sectionHeader, sectionCaption, divider,
  makeBarChart, makeLineChart, htmlTable, expander,
  ACCENT, PALETTE,
} from '../charts.js';

export function renderTiming(container, data) {
  container.appendChild(sectionHeader('Submission & Voting Timing'));
  container.appendChild(sectionCaption(
    'Timings are relative to each round\'s deadline. The submission/voting-open time uses the real 4pm deadline where known, otherwise it is estimated as the midpoint between the last submission and the first vote.'
  ));

  // submissionTimingStats returns array sorted asc by avg_hours_before_deadline
  // (lowest = latest submitter, highest = earliest)
  const subStats  = submissionTimingStats(data);  // [{player_name, avg_hours_before_deadline, min_hours_before_deadline, max_hours_before_deadline, rounds_submitted}]
  // voteTimingStats returns array sorted asc by avg_hours_after_playlist
  const voteStats = voteTimingStats(data);         // [{player_name, avg_hours_after_playlist, avg_hours_before_vote_deadline, rounds_voted}]

  // ── Record tiles: find global extremes ─────────────────────────────────
  const perRound  = timingPerRound(data);
  const subRows   = perRound.filter(e => e.sub_hours_before_deadline  != null);
  const voteRows  = perRound.filter(e => e.vote_hours_after_playlist  != null);

  // Fastest single vote = lowest vote_hours_after_playlist (voted soonest after playlist dropped)
  const fastest_vote = voteRows.length ? voteRows.reduce((a, b) => b.vote_hours_after_playlist < a.vote_hours_after_playlist ? b : a) : null;
  // Slowest single vote = highest vote_hours_after_playlist (waited longest after playlist dropped)
  const slowest_vote = voteRows.length ? voteRows.reduce((a, b) => b.vote_hours_after_playlist > a.vote_hours_after_playlist ? b : a) : null;
  // Earliest single submission = highest sub_hours_before_deadline
  const earliest_sub = subRows.length  ? subRows.reduce((a, b)  => b.sub_hours_before_deadline  > a.sub_hours_before_deadline  ? b : a) : null;
  // Latest single submission = lowest sub_hours_before_deadline
  const latest_sub   = subRows.length  ? subRows.reduce((a, b)  => b.sub_hours_before_deadline  < a.sub_hours_before_deadline  ? b : a) : null;

  // Single records use whole hours, averages retain minutes.
  function duration(hours, average = false) {
    if (hours < 1) {
      const mins = Math.round(hours * 60);
      return mins === 0 ? '< 1m' : `${mins}m`;
    }
    if (!average) return `${Math.round(hours)}h`;
    const hrs = Math.floor(hours);
    const mins = Math.round((hours - hrs) * 60);
    return mins ? `${hrs}h ${mins}m` : `${hrs}h`;
  }

  function timeCard(label, player, time, context, round, tone) {
    const card = el('div', 'time-card ' + tone);
    const dial = el('span', 'timer-dial');
    dial.setAttribute('aria-hidden', 'true');
    card.append(el('h4', '', label), dial, el('strong', '', time), el('span', 'time-context', context),
      el('b', '', player), el('span', 'time-round', round));
    return card;
  }

  const summary = el('div', 'timing-summary');
  const records = el('div', 'timing-records');
  if (fastest_vote) records.append(timeCard('Fastest Single Vote', fastest_vote.player_name,
    duration(fastest_vote.vote_hours_after_playlist), 'after playlist', fastest_vote.round_name, 'fast'));
  if (slowest_vote) records.append(timeCard('Slowest Single Vote', slowest_vote.player_name,
    duration(slowest_vote.vote_hours_after_playlist), 'after playlist', slowest_vote.round_name, 'patient'));
  if (earliest_sub) records.append(timeCard('Earliest Single Submission', earliest_sub.player_name,
    duration(earliest_sub.sub_hours_before_deadline), 'before deadline', earliest_sub.round_name, 'early'));
  if (latest_sub) records.append(timeCard('Latest Single Submission', latest_sub.player_name,
    duration(latest_sub.sub_hours_before_deadline), 'before deadline', latest_sub.round_name, 'late'));

  const podiums = el('div', 'timing-podiums');
  function podium(label, tone, entries, isVote) {
    const group = el('div', 'podium-list ' + tone);
    const list = el('ol');
    for (const [index, entry] of entries.slice(0, 3).entries()) {
      const hours = isVote ? entry.avg_hours_after_playlist : entry.avg_hours_before_deadline;
      const rounds = isVote ? entry.rounds_voted : entry.rounds_submitted;
      const row = el('li');
      row.append(el('span', 'podium-place', String(index + 1).padStart(2, '0')),
        el('b', '', entry.player_name), el('strong', '', duration(hours, true)),
        el('span', '', `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`));
      list.append(row);
    }
    group.append(el('h4', '', label), el('p', '', isVote ? 'Avg after playlist' : 'Avg before deadline'), list);
    podiums.append(group);
  }

  podium('Fastest Average Voter', 'fast',
    [...voteStats].sort((a, b) => a.avg_hours_after_playlist - b.avg_hours_after_playlist), true);
  podium('Most Patient Listener', 'patient',
    [...voteStats].sort((a, b) => b.avg_hours_after_playlist - a.avg_hours_after_playlist), true);
  podium('Submits the Earliest', 'early',
    [...subStats].sort((a, b) => b.avg_hours_before_deadline - a.avg_hours_before_deadline), false);
  podium('Cuts It Close', 'late',
    [...subStats].sort((a, b) => a.avg_hours_before_deadline - b.avg_hours_before_deadline), false);

  summary.append(records, divider(), sectionHeader('Timing Podiums'),
    sectionCaption('Top 3 per category based on average timing across all rounds.'), podiums);
  container.append(summary, divider());


  // ── Submission timing bar ───────────────────────────────────────────────
  container.appendChild(sectionHeader('Submission Timing — Hours Before Deadline'));
  const subSorted = [...subStats].sort((a, b) => b.avg_hours_before_deadline - a.avg_hours_before_deadline);
  makeBarChart(container,
    subSorted.map(e => e.player_name),
    subSorted.map(e => e.avg_hours_before_deadline),
    { color: '#ffd166', xLabel: 'Avg Hours Before Deadline', title: 'Average submission lead time per player (higher = earlier)' }
  );
  container.appendChild(expander('Open Table View', htmlTable(
    ['Player', 'Avg Hrs Before Deadline', 'Min Hrs', 'Max Hrs', 'Submissions'],
    subSorted.map(e => ({
      Player: e.player_name,
      'Avg Hrs Before Deadline': e.avg_hours_before_deadline,
      'Min Hrs': e.min_hours_before_deadline,
      'Max Hrs': e.max_hours_before_deadline,
      Submissions: e.rounds_submitted,
    }))
  )));
  container.appendChild(divider());

  // ── Vote timing: fastest listeners & last-minute voters ────────────────
  container.appendChild(sectionHeader('Vote Timing'));
  {
    const grid = el('div', 'grid-2');

    // Fastest listeners = lowest avg_hours_after_playlist (voted soonest after playlist dropped)
    const fastSorted = [...voteStats].sort((a, b) => a.avg_hours_after_playlist - b.avg_hours_after_playlist);
    const fastWrap = el('div');
    fastWrap.appendChild(el('h4', 'section-header', 'Fastest Listeners'));
    makeBarChart(fastWrap,
      fastSorted.map(e => e.player_name),
      fastSorted.map(e => e.avg_hours_after_playlist),
      { color: ACCENT, xLabel: 'Avg Hrs After Playlist' });
    grid.appendChild(fastWrap);

    // Latest voters = lowest avg_hours_before_vote_deadline
    const lateSorted = [...voteStats].sort((a, b) => a.avg_hours_before_vote_deadline - b.avg_hours_before_vote_deadline);
    const lateWrap = el('div');
    lateWrap.appendChild(el('h4', 'section-header', 'Latest Deadline Voters'));
    makeBarChart(lateWrap,
      lateSorted.map(e => e.player_name),
      lateSorted.map(e => e.avg_hours_before_vote_deadline),
      { color: '#e05252', xLabel: 'Avg Hrs Before Vote Deadline' });
    grid.appendChild(lateWrap);

    container.appendChild(grid);
  }
  container.appendChild(expander('Open Table View', htmlTable(
    ['Player', 'Avg Hrs After Playlist', 'Avg Hrs Before Vote Deadline', 'Votes Cast'],
    voteStats.map(e => ({
      Player: e.player_name,
      'Avg Hrs After Playlist': e.avg_hours_after_playlist,
      'Avg Hrs Before Vote Deadline': e.avg_hours_before_vote_deadline,
      'Votes Cast': e.rounds_voted,
    }))
  )));
  container.appendChild(divider());

  // ── Per-round line charts ───────────────────────────────────────────────
  container.appendChild(sectionHeader('Per-Round Timing'));
  container.appendChild(sectionCaption(
    'Rounds in chronological order. Each player is a separate coloured line.'
  ));

  const orderedRounds = data.rounds.map(r => r.Name);
  const allPlayerNames = [...new Set(perRound.map(e => e.player_name))].sort();

  // Submission chart
  container.appendChild(el('h4', 'section-header', 'Submission: Hours Before Deadline per Round'));
  const subSeries = allPlayerNames
    .map(player => ({
      player,
      rounds: perRound
        .filter(e => e.player_name === player && e.sub_hours_before_deadline != null)
        .map(e => ({ round: e.round_name, points: e.sub_hours_before_deadline })),
    }))
    .filter(s => s.rounds.length > 0);

  if (subSeries.length > 0) {
    makeLineChart(container, orderedRounds, subSeries, {
      title:    'Submission Lead Time per Round',
      height:   400,
      showLine: false,
    });
  } else {
    container.appendChild(el('p', 'caption', 'No submission timing data.'));
  }

  container.appendChild(divider());

  // Vote chart
  container.appendChild(el('h4', 'section-header', 'Voting: Hours Before Vote Deadline per Round'));
  const voteSeries = allPlayerNames
    .map(player => ({
      player,
      rounds: perRound
        .filter(e => e.player_name === player && e.vote_hours_before_deadline != null)
        .map(e => ({ round: e.round_name, points: e.vote_hours_before_deadline })),
    }))
    .filter(s => s.rounds.length > 0);

  if (voteSeries.length > 0) {
    makeLineChart(container, orderedRounds, voteSeries, {
      title:    'Vote Lead Time per Round',
      height:   400,
      showLine: false,
    });
  } else {
    container.appendChild(el('p', 'caption', 'No vote timing data.'));
  }

  container.appendChild(divider());

  // ── Player Deep-Dive ────────────────────────────────────────────────────
  container.appendChild(sectionHeader('Player Deep-Dive'));
  container.appendChild(sectionCaption('Select a player to see their individual submission and voting timing across all rounds.'));

  const allPlayerNamesDeep = [...new Set(perRound.map(e => e.player_name))].sort();

  const ctrlRow = el('div', 'panel-control-row');
  ctrlRow.appendChild(el('span', 'panel-label', 'Player:'));
  const playerSel = document.createElement('select');
  playerSel.className = 'panel-select';
  allPlayerNamesDeep.forEach(n => {
    const opt = document.createElement('option');
    opt.value = n; opt.textContent = n;
    playerSel.appendChild(opt);
  });
  const danielOpt = allPlayerNamesDeep.find(n => n.toLowerCase().startsWith('daniel'));
  if (danielOpt) playerSel.value = danielOpt;
  ctrlRow.appendChild(playerSel);
  container.appendChild(ctrlRow);

  const deepBody = el('div');
  container.appendChild(deepBody);

  function renderDeepDive(playerName) {
    deepBody.innerHTML = '';

    const playerSubStats  = subStats.find(e => e.player_name === playerName);
    const playerVoteStats = voteStats.find(e => e.player_name === playerName);

    const playerSubRows  = perRound
      .filter(e => e.player_name === playerName && e.sub_hours_before_deadline != null)
      .map(e => ({ round: e.round_name, value: e.sub_hours_before_deadline }));
    const playerVoteRows = perRound
      .filter(e => e.player_name === playerName && e.vote_hours_after_playlist != null)
      .map(e => ({ round: e.round_name, value: e.vote_hours_after_playlist }));

    // Sort in round order
    const roundOrder = new Map(data.rounds.map((r, i) => [r.Name, i]));
    playerSubRows.sort( (a, b) => (roundOrder.get(a.round) ?? 999) - (roundOrder.get(b.round) ?? 999));
    playerVoteRows.sort((a, b) => (roundOrder.get(a.round) ?? 999) - (roundOrder.get(b.round) ?? 999));

    // ── 4 metric tiles ──────────────────────────────────────────────────
    const tilesRow = el('div', 'timing-records deep-records');
    if (playerSubStats) {
      tilesRow.append(timeCard('Avg Submission Lead Time', playerName,
        duration(playerSubStats.avg_hours_before_deadline, true), 'avg before deadline',
        `${playerSubStats.rounds_submitted} rounds`, 'early'));
    }
    if (playerSubRows.length) {
      const earliest = playerSubRows.reduce((a, b) => b.value > a.value ? b : a);
      tilesRow.append(timeCard('Earliest Submission', playerName, duration(earliest.value),
        'before deadline', earliest.round, 'fast'));
    }
    if (playerVoteStats) {
      tilesRow.append(timeCard('Avg Voter Turnaround', playerName,
        duration(playerVoteStats.avg_hours_after_playlist, true), 'avg after playlist',
        `${playerVoteStats.rounds_voted} rounds`, 'patient'));
    }
    if (playerVoteRows.length) {
      const fastest = playerVoteRows.reduce((a, b) => b.value < a.value ? b : a);
      tilesRow.append(timeCard('Fastest Vote Cast', playerName, duration(fastest.value),
        'after playlist', fastest.round, 'fast'));
    }

    deepBody.appendChild(tilesRow);

    // ── Bar charts ───────────────────────────────────────────────────────
    const chartGrid = el('div', 'grid-2');

    const subWrap = el('div');
    subWrap.appendChild(el('h4', 'section-header', 'Hours Before Submission Deadline'));
    if (playerSubRows.length) {
      makeBarChart(subWrap,
        playerSubRows.map(e => e.round),
        playerSubRows.map(e => e.value),
        { color: '#ffd166', xLabel: 'Hours Before Deadline', title: `${playerName} — submission lead time per round` }
      );
    } else {
      subWrap.appendChild(el('p', 'caption', 'No submission data.'));
    }
    chartGrid.appendChild(subWrap);

    const voteWrap = el('div');
    voteWrap.appendChild(el('h4', 'section-header', 'Hours After Playlist Drop to Vote'));
    if (playerVoteRows.length) {
      makeBarChart(voteWrap,
        playerVoteRows.map(e => e.round),
        playerVoteRows.map(e => e.value),
        { color: ACCENT, xLabel: 'Hours After Playlist', title: `${playerName} — vote turnaround per round` }
      );
    } else {
      voteWrap.appendChild(el('p', 'caption', 'No voting data.'));
    }
    chartGrid.appendChild(voteWrap);

    deepBody.appendChild(chartGrid);
  }

  playerSel.addEventListener('change', () => renderDeepDive(playerSel.value));
  renderDeepDive(playerSel.value);
}
