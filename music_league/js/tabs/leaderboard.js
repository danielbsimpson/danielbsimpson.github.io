/**
 * tabs/leaderboard.js — 🏆 Leaderboard tab
 */

import {
  topPodiumAppearances, mostMisunderstood,
  playerRoundAverages, uniqueVotersPerPlayer, zeroPointsIncidents,
  pointsPerSubmission, nameMap, leagueStandings,
} from '../data.js';

import {
  el, sectionHeader, sectionCaption, divider,
  statTile, tileGroup, makeBarChart, makeComboChart, makeHeatmap, destroyChart, ACCENT,
} from '../charts.js';

function standingsTable(standings, averages) {
  const table = el('table', 'standings');
  table.setAttribute('aria-label', 'Standings');
  table.createTHead().insertRow().innerHTML =
    '<th>#</th><th>Player</th><th aria-label="Points bar"></th><th>Avg / rd</th><th>Pts</th>';
  const body = table.createTBody();
  const max = Math.max(1, standings[0]?.points ?? 0);
  for (const { id, rank, name, points } of standings) {
    const row = body.insertRow();
    row.insertCell().textContent = String(rank).padStart(2, '0');
    row.append(el('th', '', name));
    const bar = el('div', 'points-bar');
    bar.style.setProperty('--points', Math.max(0, points / max * 100) + '%');
    row.insertCell().append(bar);
    row.insertCell().textContent = averages.get(id) ?? '—';
    row.insertCell().textContent = points;
  }
  return table;
}

function highlights(data, averages) {
  const group = el('div', 'highlights');
  group.append(sectionHeader('Round highlights'));
  function addList(title, entries, format) {
    const tiles = entries.slice(0, 5).map((entry, index) =>
      statTile(String(index + 1).padStart(2, '0'), entry.name, format(entry)));
    group.append(tileGroup(title, tiles));
  }
  addList('Most podium finishes', topPodiumAppearances(data, 3), e => e.podium_appearances + '× top-3');
  addList('Highest round average', averages, e => e.avg_points + ' avg · ' + e.rounds + ' rounds');
  addList('Most misunderstood', mostMisunderstood(data, 5), e => e.points + ' pts');
  return group;
}

export function renderLeaderboard(container, data) {
  const standings = leagueStandings(data);
  const averages = playerRoundAverages(data);
  const avgById = new Map(averages.map(e => [e.id, e.avg_points]));
  const overview = el('div', 'overview');
  const rankings = el('div');
  rankings.append(sectionHeader('Standings'), standingsTable(standings, avgById));
  overview.append(rankings, highlights(data, averages));
  container.append(overview, divider());


  container.appendChild(sectionHeader('Points Overview — Total & Average per Round'));
  container.appendChild(sectionCaption(
    'Bars show total points earned; the lollipops show average points per round.'
  ));
  {
    // One row per player in official standings order; the stable sort keeps tiebreaks intact
    const rows = standings.map(({ id, name, points }) =>
      ({ name, total: points, avg: avgById.get(id) ?? 0 }));

    // Sort toggle
    const controls = el('div', 'sort-toggle');
    const sortLabel = el('span', 'sort-toggle-label', 'Sort by:');
    const btnTotal  = el('button', 'sort-btn active', 'Total Points');
    const btnAvg    = el('button', 'sort-btn', 'Avg / Round');
    controls.appendChild(sortLabel);
    controls.appendChild(btnTotal);
    controls.appendChild(btnAvg);
    container.appendChild(controls);

    const chartHost = el('div', '');
    container.appendChild(chartHost);

    let comboChart = null;
    const render = key => {
      const sorted = [...rows].sort((a, b) => b[key] - a[key]);
      const labels = sorted.map(r => r.name);
      destroyChart(comboChart);
      chartHost.innerHTML = '';
      comboChart = makeComboChart(chartHost, labels,
        { label: 'Total Points',       data: sorted.map(r => r.total), color: ACCENT },
        { label: 'Avg Points / Round', data: sorted.map(r => r.avg),   color: '#7ec8e3' },
        { title: 'Total & Average Points', horizontal: true, lollipop: true,
          showAxis: key === 'avg' ? 'line' : 'bar' }
      );
    };

    btnTotal.addEventListener('click', () => {
      btnTotal.classList.add('active');
      btnAvg.classList.remove('active');
      render('total');
    });
    btnAvg.addEventListener('click', () => {
      btnAvg.classList.add('active');
      btnTotal.classList.remove('active');
      render('avg');
    });

    render('total');
  }
  container.appendChild(divider());

  // Shared computations used by the per-round heatmap below
  const names  = nameMap(data.competitors);
  const pps    = pointsPerSubmission(data.submissions, data.votes);
  const uvResult = uniqueVotersPerPlayer(data);

  // ── Zero points incidents ───────────────────────────────────────────────
  container.appendChild(sectionHeader('Zero Points Incidents'));
  const zpi = zeroPointsIncidents(data);
  const zMetric = el('p', 'caption', `Total zero-point rounds across all players: ${zpi.total}`);
  container.appendChild(zMetric);
  if (zpi.byPerson.length > 0) {
    // Group incidents by player name
    const byName = new Map();
    zpi.incidents.forEach(inc => {
      if (!byName.has(inc.name)) byName.set(inc.name, []);
      byName.get(inc.name).push(inc);
    });

    const zChart = el('div', 'zero-chart');
    const maxCount = Math.max(...zpi.byPerson.map(person => person.zero_rounds));
    zChart.style.setProperty('--zero-cols', maxCount);
    zpi.byPerson.forEach(person => {
      const row = el('div', 'zero-row');
      const label = el('h4', 'zero-row-label', person.name);
      label.append(el('span', '', person.zero_rounds + '×'));
      const tracks = el('ul', 'zero-tracks');
      row.append(label, tracks);

      (byName.get(person.name) || []).forEach(inc => {
        const tile = el('li', 'zero-tile');
        const parts = [
          inc.league ? `League: ${inc.league}` : null,
          `Round: ${inc.round}`,
          `Song: ${inc.title}`,
          `Artist: ${inc.artist}`,
        ].filter(Boolean);
        tile.title = parts.join('\n');
        const tape = el('span', 'cassette');
        tape.setAttribute('aria-hidden', 'true');
        const details = el('div', 'zero-details');
        const league = inc.league.replace(/^(t5|uk|us)_league(\d+)$/i,
          (_, group, number) => group.toUpperCase() + ' League ' + number);
        const theme = data.leagueNames.length > 1 && league ? league + ' · ' + inc.round : inc.round;
        details.append(el('span', 'zero-tile-round', theme),
          el('strong', 'zero-tile-song', inc.title), el('span', 'zero-tile-artist', inc.artist));
        tile.append(tape, details);
        tracks.append(tile);
      });
      zChart.appendChild(row);
    });
    container.appendChild(zChart);
  }
  container.appendChild(divider());

  // ── Per-round heatmap (Points / Unique Voters toggle) ─────────────────────
  container.appendChild(sectionHeader('Per-Round Heatmap'));
  {
    const roundNameMap = new Map(data.rounds.map(r => [r.ID, r.Name]));
    const roundOrder   = [...data.rounds]
      .sort((a, b) => new Date(a.Created) - new Date(b.Created))
      .map(r => r.Name);

    // Build points player × round matrix
    const playerNames = standings.map(s => s.name);
    const playerIndex = new Map(playerNames.map((n, i) => [n, i]));

    const pointsMatrix = playerNames.map(() => roundOrder.map(() => 0));
    pps.forEach(p => {
      const playerName = names.get(p['Submitter ID']);
      const roundName  = roundNameMap.get(p['Round ID']);
      if (playerName && roundName) {
        const ri = playerIndex.get(playerName);
        const ci = roundOrder.indexOf(roundName);
        if (ri !== undefined && ci !== -1) pointsMatrix[ri][ci] = p.TotalPoints;
      }
    });

    // Build unique voters player × round matrix
    const { pivot, totals: uvTotals, orderedRounds } = uvResult;
    const uvPlayers = uvTotals.map(e => e.Player);
    const uvMatrix  = uvPlayers.map(player => {
      const rowMap = pivot.get(player) || new Map();
      return orderedRounds.map(col => rowMap.get(col) || 0);
    });

    // Metric toggle
    const controls = el('div', 'sort-toggle');
    controls.appendChild(el('span', 'sort-toggle-label', 'Show:'));
    const btnPoints = el('button', 'sort-btn active', 'Points');
    const btnVotes  = el('button', 'sort-btn', 'Unique Voters');
    controls.appendChild(btnPoints);
    controls.appendChild(btnVotes);
    container.appendChild(controls);

    const heatHost = el('div', '');
    container.appendChild(heatHost);

    const render = metric => {
      heatHost.innerHTML = '';
      if (metric === 'points') {
        makeHeatmap(heatHost, playerNames, roundOrder, pointsMatrix, {
          title: 'Points earned per player per round',
          cellW: Math.max(30, Math.min(50, Math.floor(700 / Math.max(roundOrder.length, 1)))),
          cellH: 26,
          colorRange: ['#0a1a10', ACCENT],
        });
      } else {
        makeHeatmap(heatHost, uvPlayers, orderedRounds, uvMatrix, {
          title: 'Unique voters per player per round',
          cellW: Math.max(30, Math.min(50, Math.floor(700 / Math.max(orderedRounds.length, 1)))),
          cellH: 26,
          colorRange: ['#0e0a1e', '#c77dff'],
        });
      }
    };

    btnPoints.addEventListener('click', () => {
      btnPoints.classList.add('active');
      btnVotes.classList.remove('active');
      render('points');
    });
    btnVotes.addEventListener('click', () => {
      btnVotes.classList.add('active');
      btnPoints.classList.remove('active');
      render('votes');
    });

    render('points');
  }
  container.appendChild(divider());

  // ── Unique Voters ───────────────────────────────────────────────────────
  container.appendChild(sectionHeader('Unique Voters'));
  container.appendChild(sectionCaption(
    'Distinct voters who gave each player ≥1 point, counted per round.'
  ));
  makeBarChart(container,
    uvResult.totals.map(e => e.Player),
    uvResult.totals.map(e => e.TotalUniqueVoters),
    { color: '#c77dff', xLabel: 'Total Unique Voters', title: 'Total Unique Voters Per Player (summed across rounds)' }
  );
}
