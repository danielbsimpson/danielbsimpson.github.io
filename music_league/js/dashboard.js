import { leagueStandings } from './data.js';
import { el } from './charts.js';

const filters = document.getElementById('filters');
document.addEventListener('click', event => {
  if (!filters.contains(event.target)) filters.open = false;
});
filters.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    filters.open = false;
    filters.querySelector('summary').focus();
  }
});

export function updateHeader(data, count, group) {
  const { competitors, rounds, submissions, votes } = data;
  const total = votes.reduce((sum, vote) => sum + Number(vote.Points || 0), 0);
  const cumulative = document.querySelector('input[name="mode"]:checked').value === 'cumulative';
  const leagues = count + (count === 1 ? ' league' : ' leagues');
  const groupName = group.replace(/ Leagues$/, '');
  const region = document.getElementById('region-label');
  if (region) region.textContent = cumulative ? 'Work · ' + groupName : 'Work';
  const selection = cumulative
    ? groupName + ' · ' + leagues
    : document.getElementById('single-league-select').selectedOptions[0].text;
  document.getElementById('selection').textContent = cumulative ? 'Cumulative · ' + leagues : selection;
  const caption = document.getElementById('page-caption');
  caption.replaceChildren(...[
    leagues,
    rounds.length + ' rounds',
    new Set(competitors.map(c => c.ID)).size + ' competitors',
    submissions.length + ' submissions',
    total.toLocaleString() + ' points given',
  ].map(text => el('span', '', text)));

  const hero = document.getElementById('leader');
  hero.replaceChildren();
  const [first, second] = leagueStandings(data);
  if (!first) return;

  const score = el('p', 'score');
  score.append(el('strong', '', String(first.points)), ' points');
  if (second) {
    const gap = first.points - second.points;
    const margin = gap ? gap + (gap === 1 ? ' point' : ' points') + ' ahead of ' : 'Level on points with ';
    score.append(el('span', '', margin + second.name));
  }
  const disc = el('div', 'disc');
  disc.setAttribute('aria-hidden', 'true');
  disc.append(el('span', 'disc-label', '01'));
  hero.append(disc, el('p', 'edition', '★  ' + selection + ' / First place'),
    el('h2', first.name.length > 10 ? 'long-name' : '', first.name), score);
}
