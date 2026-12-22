import { icon, categoryInfo } from './icons.js';
import { artwork } from './art.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const dialogContent = document.querySelector('#dialog-content');
const headerActions = document.querySelector('#header-actions');
const categories = Object.keys(categoryInfo);
const stages = ['Planned', 'Applied', 'Shortlisted', 'Selected', 'Rejected', 'Completed'];
const formats = ['Online', 'Offline', 'Hybrid'];
const funding = ['Not specified', 'Fully funded', 'Partially funded', 'Unfunded'];
const blankFilters = () => ({ query: '', category: '', domain: '', location: '', country: '', format: '', fee: '', funding: '', deadline: '' });
const state = {
  data: { opportunities: [], user: null, saved: [], applications: [], teams: [], listings: [], review: [] },
  filters: blankFilters(), sort: 'recommended', view: 'grid', showAllCategories: false,
  guestSaved: readStore('hub-saved', []), compare: readStore('hub-compare', []),
  month: new Date(new Date().getFullYear(), new Date().getMonth(), 1), pending: null
};
function readStore(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
const route = () => {
  try { return decodeURIComponent(location.hash.slice(1) || 'home'); }
  catch { return 'home'; }
};
function localISO(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const active = r => !r.deadline || r.deadline >= localISO();
const find = id => state.data.opportunities.find(r => r.id === id);
const savedIds = () => state.data.user ? state.data.saved : state.guestSaved;
const isSaved = id => savedIds().includes(id);
const appFor = id => state.data.applications.find(a => a.opportunityId === id);
function alertRows() {
  const ids = new Set([...savedIds(), ...state.data.applications.filter(a => a.reminder).map(a => a.opportunityId)]);
  return [...ids].map(find).filter(r => r && daysLeft(r.deadline) >= 0 && daysLeft(r.deadline) <= 7)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}
const alertKey = () => 'hub-read-' + (state.data.user?.id || 'guest');
const alertId = r => r.id + ':' + r.deadline;
const unreadAlerts = () => alertRows().filter(r => !readStore(alertKey(), []).includes(alertId(r)));
function dateLabel(value, year = true) {
  if (!value) return 'To be announced';
  const d = new Date(value + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
}
function daysLeft(value) {
  if (!value) return Infinity;
  return Math.round((Date.parse(value + 'T00:00:00Z') - Date.parse(localISO() + 'T00:00:00Z')) / 86400000);
}
function deadlineText(r) {
  const days = daysLeft(r.deadline);
  if (days < 0) return 'Closed';
  if (days === 0) return 'Closes today';
  if (days <= 7) return days + ' day' + (days === 1 ? '' : 's') + ' left';
  return dateLabel(r.deadline, false);
}
function feeLabel(r) { return Number(r.fee) === 0 ? 'Free to apply' : '₹' + Number(r.fee).toLocaleString('en-IN') + ' fee'; }
function button(label, action, ico = '', cls = 'button secondary', extra = '') {
  return '<button type="button" class="' + cls + '" data-act="' + action + '" ' + extra + '>' +
    (ico ? icon(ico, 18) : '') + esc(label) + '</button>';
}
function link(label, href, cls = 'button secondary', ico = '') {
  return '<a class="' + cls + '" href="#' + esc(href) + '">' + (ico ? icon(ico, 18) : '') + esc(label) + '</a>';
}
function options(values, selected, first = '') {
  return (first ? '<option value="">' + esc(first) + '</option>' : '') + values.map(v =>
    '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
}
function notify(message) {
  const el = document.querySelector('#toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => el.classList.remove('visible'), 3500);
}
async function request(path, body) {
  const res = await fetch('/api/' + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  let data;
  try { data = await res.json(); } catch { throw Error('Could not reach the server.'); }
  if (!res.ok) throw Error(data.error || 'Something went wrong.');
  return data;
}
async function refresh() { state.data = await request('bootstrap'); }
function navigate(hash) {
  if (route() === hash) { render(); scrollForRoute(); }
  else location.hash = hash;
}
function scrollForRoute() {
  const page = route();
  if (page === 'categories' || page === 'how') {
    document.getElementById(page)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else window.scrollTo(0, 0);
}
function renderHeader() {
  const user = state.data.user;
  const count = savedIds().length;
  headerActions.innerHTML =
    '<a class="notification-link" href="#notifications" aria-label="Deadline notifications">' + icon('bell', 20) +
    (unreadAlerts().length ? '<span class="notification-dot"></span>' : '') + '</a>' +
    '<a class="saved-link" href="#saved" aria-label="Saved opportunities">' + icon('bookmark', 20) +
    '<span>Saved</span>' + (count ? '<b class="count-badge">' + count + '</b>' : '') + '</a>' +
    '<span class="header-divider"></span>' +
    (user
      ? '<a href="#account" class="account-link"><span class="avatar">' + esc(user.name.charAt(0).toUpperCase()) + '</span><span>' + esc(user.name.split(' ')[0]) + '</span></a>'
      : button('Sign in', 'login', '', 'button text-button') + button('Join free', 'signup', '', 'button primary small'));
  document.querySelector('#mobile-menu').innerHTML = icon('menu', 23);
  const current = route();
  document.querySelectorAll('[data-nav]').forEach(el => {
    const key = el.dataset.nav;
    el.classList.toggle('selected', key === current || (key === 'explore' && current === 'home'));
  });
}
function hero() {
  return '<section class="hero" aria-labelledby="hero-title">' +
    '<div class="hero-copy"><div class="eyebrow"><span class="eyebrow-dot"></span> OPPORTUNITY DISCOVERY</div>' +
    '<h1 id="hero-title">Every opportunity.<br><span>One platform.</span></h1>' +
    '<p>Discover competitions, internships, scholarships and funding opportunities, all in one place.</p>' +
    '<form class="hero-search" id="hero-search">' + icon('search', 22) +
    '<input name="query" aria-label="Search opportunities" placeholder="Search opportunities, skills, or domains…" autocomplete="off">' +
    '<button type="submit" class="button primary">Search ' + icon('arrow', 17) + '</button></form>' +
    '<div class="quick-filters"><span>Quick filters</span>' +
    button('Free to apply', 'quick-free', '', 'quick-chip') +
    button('Online', 'quick-online', '', 'quick-chip') +
    button('Fully funded', 'quick-funded', '', 'quick-chip') + '</div></div>' +
    '<div class="hero-illustration" aria-hidden="true"><img src="/hero.svg" alt=""></div></section>';
}
function categorySection() {
  const visible = state.showAllCategories ? categories : categories.slice(0, 6);
  return '<section class="category-section" id="categories"><div class="section-heading">' +
    '<div><div class="section-kicker">BROWSE</div><h2>Explore by category</h2></div>' +
    button(state.showAllCategories ? 'Show less' : 'View all categories', 'all-categories', 'arrow', 'button inline-link') +
    '</div><div class="category-grid">' + visible.map(cat => {
      const [ico, color] = categoryInfo[cat];
      const n = state.data.opportunities.filter(r => r.category === cat && active(r)).length;
      return '<button class="category-tile" data-act="category" data-value="' + esc(cat) + '">' +
        '<span class="category-icon ' + color + '">' + icon(ico, 24) + '</span>' +
        '<span class="category-arrow">' + icon('northeast', 16) + '</span>' +
        '<strong>' + esc(cat) + '</strong><small>' + n + ' active ' + (n === 1 ? 'listing' : 'listings') + '</small></button>';
    }).join('') + '</div></section>';
}
function filtered() {
  const f = state.filters;
  const query = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  let rows = state.data.opportunities.filter(r => {
    const hay = [r.title, r.organization, r.category, r.domain, r.location, r.country, r.education, r.description, r.funding, r.reward].join(' ').toLowerCase();
    return (!f.category || r.category === f.category) && (!f.domain || r.domain.toLowerCase().includes(f.domain.toLowerCase())) &&
      (!f.location || r.location.toLowerCase().includes(f.location.toLowerCase())) &&
      (!f.country || r.country.toLowerCase().includes(f.country.toLowerCase())) &&
      (!f.format || r.format === f.format) && (!f.fee || (f.fee === 'Free' ? r.fee === 0 : r.fee > 0)) &&
      (!f.funding || r.funding === f.funding) &&
      (f.deadline === 'All dates' || (active(r) && (!f.deadline || daysLeft(r.deadline) <= Number(f.deadline)))) &&
      query.every(word => hay.includes(word));
  });
  if (state.sort === 'recommended' && state.data.user) rows.sort((a, b) => matchScore(b) - matchScore(a));
  else if (state.sort === 'deadline') rows.sort((a, b) => a.deadline.localeCompare(b.deadline));
  else if (state.sort === 'title') rows.sort((a, b) => a.title.localeCompare(b.title));
  else if (state.sort === 'fee') rows.sort((a, b) => a.fee - b.fee);
  else if (state.sort === 'newest') rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return rows;
}
function matchTerms(r) {
  const u = state.data.user;
  if (!u) return [];
  const terms = [u.branch, ...u.interests.split(',')].map(s => s.trim()).filter(s => s.length >= 3);
  const text = [r.title, r.domain, r.category, r.description].join(' ').toLowerCase();
  return [...new Set(terms.filter(term => text.includes(term.toLowerCase())))];
}
function matchScore(r) { return matchTerms(r).length; }
function recommendations() {
  const rows = state.data.opportunities.filter(r => active(r) && matchScore(r) > 0)
    .sort((a, b) => matchScore(b) - matchScore(a)).slice(0, 3);
  if (!rows.length) return '';
  return '<section class="discover-section"><div class="section-heading"><div><div class="section-kicker">YOUR PROFILE</div>' +
    '<h2>Recommended for you</h2><p class="section-subtitle">Matches based on your branch and interests.</p></div>' +
    link('Edit profile', 'account', 'button inline-link', 'arrow') + '</div><div class="opportunity-grid">' +
    rows.map(card).join('') + '</div></section>';
}
function card(r) {
  const [ico, color] = categoryInfo[r.category] || ['spark', 'violet'];
  const saved = isSaved(r.id), compared = state.compare.includes(r.id);
  return '<article class="opportunity-card">' +
    '<div class="card-image ' + color + '">' + artwork(r.category, r.id) +
    '<span class="image-label">' + (r.demo ? 'Sample listing' : r.verified ? 'Verified listing' : 'Community listing') + '</span>' +
    '<button class="card-save' + (saved ? ' is-saved' : '') + '" data-act="save" data-id="' + esc(r.id) + '" aria-label="' + (saved ? 'Remove from saved' : 'Save opportunity') + '" aria-pressed="' + saved + '">' + icon('bookmark', 19) + '</button></div>' +
    '<div class="card-body"><div class="card-tags"><span class="tag ' + color + '">' + icon(ico, 13) + esc(r.category) + '</span>' +
    (daysLeft(r.deadline) <= 7 && active(r) ? '<span class="urgent-tag">' + esc(deadlineText(r)) + '</span>' : '') + '</div>' +
    '<h3><a href="#opportunity/' + esc(r.id) + '">' + esc(r.title) + '</a></h3>' +
    '<p class="organization">' + esc(r.organization) + '</p>' +
    '<div class="card-meta"><span>' + icon('pin', 16) + esc(r.location) + ' · ' + esc(r.format) + '</span>' +
    '<span>' + icon('calendar', 16) + 'By ' + esc(dateLabel(r.deadline)) + '</span></div>' +
    '<div class="card-footer"><span class="fee-label">' + esc(feeLabel(r)) + '</span>' +
    '<div class="card-actions"><button class="mini-button' + (compared ? ' is-saved' : '') + '" data-act="compare-add" data-id="' + esc(r.id) + '" aria-label="' + (compared ? 'Remove from comparison' : 'Compare opportunity') + '" aria-pressed="' + compared + '">' + icon('compare', 18) + '</button>' +
    '<a class="card-open" href="#opportunity/' + esc(r.id) + '" aria-label="View ' + esc(r.title) + '">' + icon('arrow', 18) + '</a></div></div></div></article>';
}
function filterChips() {
  const f = state.filters;
  return Object.entries(f).filter(([, value]) => value).map(([key, value]) =>
    '<button class="filter-chip" data-act="remove-filter" data-value="' + key + '">' + esc(value) + icon('x', 14) + '</button>').join('');
}
function discovery(home = false) {
  const rows = filtered();
  const shown = home ? rows.slice(0, 6) : rows;
  return '<section class="discover-section" id="discover"><div class="section-heading">' +
    '<div><div class="section-kicker">DISCOVER</div><h2>' + (home ? 'Discover opportunities' : 'Explore opportunities') + '</h2>' +
    '<p class="section-subtitle">' + rows.length + ' ' + (rows.length === 1 ? 'listing' : 'listings') + ' found</p></div>' +
    (home ? link('View all opportunities', 'explore', 'button inline-link', 'arrow') : '') +
    '</div>' +
    '<div class="discovery-toolbar"><form class="toolbar-search" id="listing-search">' + icon('search', 19) +
    '<input name="query" value="' + esc(state.filters.query) + '" placeholder="Search listings" aria-label="Search listings"><button type="submit" class="search-submit">Search</button></form>' +
    '<div class="toolbar-actions">' + button('Filters', 'filters', 'sliders', 'button secondary') +
    '<label class="sort-control"><span>Sort</span><select id="sort" aria-label="Sort opportunities">' +
    [['recommended', 'Recommended'], ['deadline', 'Closing soon'], ['newest', 'Newest'], ['title', 'Title A–Z'], ['fee', 'Lowest fee']].map(([v, l]) =>
      '<option value="' + v + '"' + (state.sort === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<div class="view-switch"><button data-act="view-grid" class="' + (state.view === 'grid' ? 'on' : '') + '" aria-label="Grid view">' + icon('grid', 18) + '</button>' +
    '<button data-act="view-list" class="' + (state.view === 'list' ? 'on' : '') + '" aria-label="List view">' + icon('list', 18) + '</button></div></div></div>' +
    (filterChips() ? '<div class="filter-chips">' + filterChips() + button('Clear all', 'clear-filters', '', 'button inline-link') + '</div>' : '') +
    (shown.some(r => r.demo) ? '<p class="sample-note">' + icon('spark', 15) + ' Sample listings are included to demonstrate the platform.</p>' : '') +
    (shown.length ? '<div class="opportunity-grid ' + (state.view === 'list' ? 'list-view' : '') + '">' + shown.map(card).join('') + '</div>'
      : emptyState('No matching opportunities', 'Try clearing filters or searching for a different term.', button('Clear filters', 'clear-filters', '', 'button primary'))) +
    (home && rows.length > shown.length ? '<div class="more-row">' + link('Explore all ' + rows.length + ' listings', 'explore', 'button secondary', 'arrow') + '</div>' : '') +
    '</section>';
}
function howSection() {
  const steps = [
    ['search', 'Discover', 'Search across categories and narrow results to your interests.'],
    ['bookmark', 'Save', 'Keep promising opportunities together in your saved list.'],
    ['calendar', 'Track', 'Manage application stages and upcoming deadlines.']
  ];
  return '<section class="how-section" id="how"><div class="section-kicker">GET STARTED</div><h2>How it works</h2>' +
    '<div class="how-grid">' + steps.map(([ico, title, desc], i) => '<div class="how-card"><span class="how-icon">' + icon(ico, 23) +
      '</span><div><small>STEP 0' + (i + 1) + '</small><h3>' + title + '</h3><p>' + desc + '</p></div></div>').join('') + '</div></section>';
}
function emptyState(title, text, action = '') {
  return '<div class="empty-state"><span class="empty-icon">' + icon('spark', 26) + '</span><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + action + '</div>';
}
function pageHeading(kicker, title, subtitle = '') {
  return '<div class="page-heading"><div class="section-kicker">' + esc(kicker) + '</div><h1>' + esc(title) + '</h1>' +
    (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') + '</div>';
}
function accountNav() {
  const items = [['account', 'Profile', 'user'], ['saved', 'Saved', 'bookmark'], ['applications', 'Applications', 'briefcase'],
    ['calendar', 'Calendar', 'calendar'], ['notifications', 'Alerts', 'bell'], ['teams', 'Teams', 'users'], ['host', 'Host a listing', 'plus']];
  if (state.data.user?.role === 'admin') items.push(['review', 'Review queue', 'shield'], ['sources', 'Sources', 'globe']);
  return '<nav class="account-nav" aria-label="Workspace navigation">' + items.map(([href, name, ico]) =>
    '<a href="#' + href + '" class="' + (route() === href ? 'current' : '') + '">' + icon(ico, 17) + esc(name) + '</a>').join('') + '</nav>';
}
function gate(title, text) {
  return pageHeading('YOUR WORKSPACE', title, text) + emptyState('Sign in to continue', 'Your workspace is private to your account.',
    button('Sign in', 'login', '', 'button primary') + button('Create account', 'signup', '', 'button secondary'));
}
function details(id) {
  const r = find(id);
  if (!r) return emptyState('Listing unavailable', 'This opportunity could not be found.', link('Back to explore', 'explore'));
  const [ico, color] = categoryInfo[r.category] || ['spark', 'violet'];
  const applied = appFor(id);
  return '<div class="detail-wrap"><a class="back-link" href="#explore">' + icon('arrow', 17) + ' Back to explore</a>' +
    '<div class="detail-art ' + color + '">' + artwork(r.category, 'detail' + id) + '</div>' +
    '<div class="detail-layout"><article class="detail-main"><div class="card-tags"><span class="tag ' + color + '">' + icon(ico, 14) + esc(r.category) + '</span>' +
    '<span class="tag neutral">' + (r.demo ? 'Sample listing' : r.verified ? 'Verified listing' : 'Community listing') + '</span></div>' +
    '<h1>' + esc(r.title) + '</h1><p class="detail-org">' + esc(r.organization) + '</p>' +
    '<h2>About this opportunity</h2><p class="body-copy">' + esc(r.description) + '</p>' +
    '<h2>Eligibility and participation</h2><dl class="facts"><div><dt>Education</dt><dd>' + esc(r.education || 'Not specified') +
    '</dd></div><div><dt>Team size</dt><dd>' + esc(r.teamSize || 'Not specified') + '</dd></div><div><dt>Domain</dt><dd>' +
    esc(r.domain) + '</dd></div><div><dt>Funding</dt><dd>' + esc(r.funding) + '</dd></div></dl>' +
    (r.demo ? '<p class="notice">This is a fictional sample listing. There is no external registration page.</p>' :
      r.verified ? '<p class="notice">An administrator marked the source as checked on ' + esc(dateLabel(r.verifiedAt.slice(0, 10))) + '.</p>'
        : '<p class="notice">Community listing. Check the official source for current details.</p>') +
    '</article><aside class="detail-panel"><h2>At a glance</h2><dl class="facts vertical">' +
    [['calendar', 'Deadline', dateLabel(r.deadline)], ['pin', 'Location', r.location + ' · ' + r.format],
      ['briefcase', 'Registration', feeLabel(r)], ['trophy', 'Reward or benefit', r.reward || 'Not specified']].map(([i, k, v]) =>
      '<div><dt>' + icon(i, 18) + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>' +
    (!r.demo && r.url ? '<a class="button primary full" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">Official application ' + icon('external', 17) + '</a>' : '') +
    button(applied ? 'Update application' : 'Track application', 'track', 'briefcase', 'button secondary full', 'data-id="' + esc(id) + '"') +
    button(isSaved(id) ? 'Remove from saved' : 'Save opportunity', 'save', 'bookmark', 'button secondary full', 'data-id="' + esc(id) + '"') +
    button(state.compare.includes(id) ? 'Remove from comparison' : 'Compare', 'compare-add', 'compare', 'button text-button full', 'data-id="' + esc(id) + '"') +
    '</aside></div></div>';
}
function savedPage() {
  const rows = savedIds().map(find).filter(Boolean);
  return (state.data.user ? accountNav() : '') + pageHeading('YOUR WORKSPACE', 'Saved opportunities', 'Your bookmarked listings, collected in one place.') +
    (rows.length ? '<div class="opportunity-grid">' + rows.map(card).join('') + '</div>' :
      emptyState('Nothing saved yet', 'Bookmark a listing while exploring to find it here.', link('Explore opportunities', 'explore', 'button primary', 'arrow')));
}
function applicationsPage() {
  if (!state.data.user) return gate('Application tracker', 'Sign in to track your application progress.');
  const rows = state.data.applications;
  return accountNav() + pageHeading('YOUR WORKSPACE', 'Application tracker', 'Update your progress and keep notes for each application.') +
    (rows.length ? '<div class="workspace-list">' + rows.map(a => {
      const r = find(a.opportunityId);
      return r ? '<article class="workspace-card"><div><span class="tag neutral">' + esc(a.stage) + '</span><h3><a href="#opportunity/' +
        esc(r.id) + '">' + esc(r.title) + '</a></h3><p>' + esc(r.organization) + ' · By ' + esc(dateLabel(r.deadline)) +
        '</p>' + (a.notes ? '<p class="notes">' + esc(a.notes) + '</p>' : '') + '</div><div class="row-actions">' +
        button('Edit', 'track', '', 'button secondary', 'data-id="' + esc(r.id) + '"') +
        button('Remove', 'remove-application', '', 'button text-button', 'data-id="' + esc(r.id) + '"') + '</div></article>' : '';
    }).join('') + '</div>' : emptyState('No applications tracked', 'Open an opportunity and select Track application to get started.', link('Explore opportunities', 'explore', 'button primary', 'arrow')));
}
function calendarPage() {
  const d = state.month, y = d.getFullYear(), m = d.getMonth();
  const first = new Date(y, m, 1).getDay(), count = new Date(y, m + 1, 0).getDate();
  const tracked = new Set([...savedIds(), ...state.data.applications.filter(a => a.reminder).map(a => a.opportunityId)]);
  const events = [...tracked].map(find).filter(Boolean);
  let cells = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => '<div class="calendar-weekday">' + day + '</div>').join('');
  for (let i = 0; i < first; i++) cells += '<div class="calendar-cell muted"></div>';
  for (let day = 1; day <= count; day++) {
    const iso = localISO(new Date(y, m, day));
    cells += '<div class="calendar-cell' + (iso === localISO() ? ' today' : '') + '"><b>' + day + '</b>' +
      events.filter(r => r.deadline === iso).map(r => '<a href="#opportunity/' + esc(r.id) + '">' + esc(r.title) + '</a>').join('') + '</div>';
  }
  return accountNav() + pageHeading('YOUR WORKSPACE', 'Deadline calendar', 'Deadlines for saved opportunities and tracked applications.') +
    '<div class="calendar-panel"><div class="calendar-head">' + button('Previous', 'month-prev', '', 'button secondary') +
    '<h2>' + esc(d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })) + '</h2>' +
    button('Next', 'month-next', '', 'button secondary') + '</div><div class="calendar-grid">' + cells + '</div></div>';
}
function notificationsPage() {
  const rows = alertRows(), unread = new Set(unreadAlerts().map(alertId));
  return (state.data.user ? accountNav() : '') + pageHeading('YOUR WORKSPACE', 'Deadline alerts',
    'Reminders for saved and tracked opportunities closing in the next seven days.') +
    (rows.length ? '<div class="page-actions">' + button('Mark all as read', 'read-alerts', 'check', 'button secondary') +
      '</div><div class="workspace-list">' + rows.map(r => '<article class="workspace-card"><div>' +
      '<span class="tag ' + (unread.has(alertId(r)) ? 'coral' : 'neutral') + '">' +
      (unread.has(alertId(r)) ? 'Unread' : 'Read') + '</span><h3><a href="#opportunity/' + esc(r.id) + '">' +
      esc(r.title) + '</a></h3><p>' + esc(deadlineText(r)) + ' · ' + esc(dateLabel(r.deadline)) +
      (r.demo ? ' · Sample listing' : '') + '</p></div></article>').join('') + '</div>'
      : emptyState('No upcoming alerts', 'Save an opportunity or track its application to see approaching deadlines.',
        link('Explore opportunities', 'explore', 'button primary', 'arrow')));
}
function teamsPage() {
  if (!state.data.user) return gate('Teams', 'Create or join teams for collaborative opportunities.');
  return accountNav() + pageHeading('YOUR WORKSPACE', 'Find a team', 'Create a team or request to join an existing one.') +
    '<div class="page-actions">' + button('Create team', 'create-team', 'plus', 'button primary') + '</div>' +
    (state.data.teams.length ? '<div class="workspace-list">' + state.data.teams.map(t => {
      const member = t.members.some(m => m.id === state.data.user.id), owner = t.ownerId === state.data.user.id;
      return '<article class="workspace-card"><div><h3>' + esc(t.name) + '</h3><p>' + esc(t.description) +
        '</p><small>Led by ' + esc(t.ownerName) + ' · ' + t.members.length + ' members' +
        (t.opportunityId && find(t.opportunityId) ? ' · ' + esc(find(t.opportunityId).title) : '') + '</small>' +
        (owner ? t.requests.map(r => '<div class="request-row"><span>' + esc(r.name) + ' requests to join</span>' +
          button('Accept', 'team-accept', '', 'button secondary', 'data-id="' + esc(t.id) + '" data-user="' + esc(r.userId) + '"') +
          button('Decline', 'team-decline', '', 'button text-button', 'data-id="' + esc(t.id) + '" data-user="' + esc(r.userId) + '"') + '</div>').join('') : '') +
        '</div>' + (member ? '<span class="tag neutral">Member</span>' : t.myRequest === 'pending' ? '<span class="tag neutral">Request sent</span>'
          : button('Request to join', 'team-request', '', 'button secondary', 'data-id="' + esc(t.id) + '"')) + '</article>';
    }).join('') + '</div>' : emptyState('No teams yet', 'Create the first team to find collaborators.'));
}
function profilePage() {
  if (!state.data.user) return gate('Your workspace', 'Sign in to manage your profile and applications.');
  const u = state.data.user;
  return accountNav() + pageHeading('YOUR WORKSPACE', 'Profile', 'Update your details and interests.') +
    '<div class="form-panel"><form id="profile-form" class="stack-form">' +
    field('Name', 'name', u.name, true) + field('Email', 'email', u.email, false, 'email', true) +
    field('Branch or field', 'branch', u.branch) + field('Graduation year', 'graduation', u.graduation) +
    field('Interests', 'interests', u.interests) + '<button class="button primary" type="submit">Save profile</button></form>' +
    '<div class="panel-divider"></div>' + button('Sign out', 'logout', '', 'button secondary') + '</div>';
}
function field(label, name, value = '', required = false, type = 'text', disabled = false) {
  return '<label class="field"><span>' + esc(label) + '</span><input type="' + type + '" name="' + name + '" value="' + esc(value) +
    '"' + (required ? ' required' : '') + (disabled ? ' disabled' : '') + '></label>';
}
function selectField(label, name, values, value = '', first = '') {
  return '<label class="field"><span>' + esc(label) + '</span><select name="' + name + '">' + options(values, value, first) + '</select></label>';
}
function hostPage(id = '') {
  if (!state.data.user) return gate('Host a listing', 'Sign in to submit an opportunity for review.');
  const r = id ? state.data.listings.find(x => x.id === id) : {};
  if (!r) return emptyState('Listing unavailable', 'You can only edit your own submissions.', link('Host a listing', 'host'));
  return accountNav() + pageHeading('ORGANIZER TOOLS', id ? 'Edit listing' : 'Host a listing',
    id ? 'Changes return the listing to the review queue.' : 'Submit an opportunity for administrator review before it appears in discovery.') +
    '<div class="form-panel wide"><form id="host-form" data-id="' + esc(id) + '" class="stack-form"><div class="form-grid">' +
    field('Opportunity title', 'title', r.title || '', true) + field('Organization', 'organization', r.organization || '', true) +
    selectField('Category', 'category', categories, r.category || categories[0]) + field('Domain', 'domain', r.domain || '', true) +
    field('Location', 'location', r.location || '', true) + field('Country', 'country', r.country || 'India', true) +
    selectField('Format', 'format', formats, r.format || formats[0]) + field('Deadline', 'deadline', r.deadline || '', true, 'date') +
    field('Registration fee (INR)', 'fee', r.fee ?? '0', true, 'number') + field('Reward or benefit', 'reward', r.reward || '') +
    field('Eligibility', 'education', r.education || '', true) + field('Team size', 'teamSize', r.teamSize || '') +
    selectField('Funding', 'funding', funding, r.funding || funding[0]) + field('Official application URL', 'url', r.url || '', true, 'url') +
    '</div><label class="field"><span>Description</span><textarea name="description" required maxlength="4000" rows="5">' + esc(r.description || '') + '</textarea></label>' +
    '<button class="button primary" type="submit">Submit for review</button></form></div>' +
    (state.data.listings.length ? '<h2 class="subheading">Your submissions</h2><div class="workspace-list">' + state.data.listings.map(r =>
      '<article class="workspace-card"><div><h3>' + esc(r.title) + '</h3><p>' + esc(r.status) + ' · By ' + esc(dateLabel(r.deadline)) +
      '</p></div><div class="row-actions">' + (r.status === 'published' ? link('View', 'opportunity/' + r.id) : '') +
      link('Edit', 'host/' + r.id) + '</div></article>').join('') + '</div>' : '');
}
function reviewPage() {
  if (state.data.user?.role !== 'admin') return emptyState('Access restricted', 'This page is available to administrators.', link('Explore', 'explore'));
  return accountNav() + pageHeading('ADMINISTRATION', 'Review queue', 'Check the source and details before publishing submissions.') +
    '<div class="page-actions">' + button('Import CSV', 'import-csv', 'plus', 'button primary') +
    button('Remove sample listings', 'clear-samples', '', 'button secondary') + link('Manage sources', 'sources', 'button secondary', 'globe') + '</div>' +
    (state.data.review.length ? '<div class="workspace-list">' + state.data.review.map(r =>
      '<article class="workspace-card review-card"><div><h3>' + esc(r.title) + '</h3><p>' + esc(r.organization) + ' · ' + esc(r.category) +
      ' · By ' + esc(dateLabel(r.deadline)) + '</p><p class="body-copy">' + esc(r.description) + '</p>' +
      '<details class="review-details"><summary>Submitted details</summary><dl class="facts">' +
      [['Domain', r.domain], ['Location', r.location + ', ' + r.country], ['Format', r.format], ['Fee', feeLabel(r)],
        ['Eligibility', r.education], ['Team size', r.teamSize || 'Not specified'], ['Reward', r.reward || 'Not specified'],
        ['Funding', r.funding]].map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') +
      '</dl></details>' +
      '<a class="source-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">Open submitted source ' + icon('external', 16) + '</a>' +
      '<label class="check-label"><input type="checkbox" data-verify="' + esc(r.id) + '"> I checked the official source and details</label></div>' +
      '<div class="row-actions">' + button('Approve', 'approve', '', 'button primary', 'data-id="' + esc(r.id) + '"') +
      button('Reject', 'reject', '', 'button secondary', 'data-id="' + esc(r.id) + '"') + '</div></article>').join('') + '</div>' :
      emptyState('Queue is clear', 'New organizer submissions will appear here.'));
}
function sourcesPage() {
  if (state.data.user?.role !== 'admin') return emptyState('Access restricted', 'This page is available to administrators.', link('Explore', 'explore'));
  const feeds = state.data.feeds || [];
  return accountNav() + pageHeading('ADMINISTRATION', 'Opportunity sources', 'Manage authorized public JSON feeds and monitor imports.') +
    (state.data.feedsConfigured
      ? '<div class="form-panel wide"><form id="feed-form" class="stack-form"><div class="form-grid">' +
        field('Source name', 'label', '', true) + field('Public HTTPS JSON feed URL', 'url', '', true, 'url') +
        '</div><button class="button primary" type="submit">Add source</button></form></div>'
      : '<p class="notice">Set FEED_ALLOWED_HOSTS to the permitted feed hostnames and restart the server to enable scheduled imports. See the README for the feed format.</p>') +
    '<h2 class="subheading">Configured sources</h2>' +
    (feeds.length ? '<div class="workspace-list">' + feeds.map(f => '<article class="workspace-card"><div><h3>' + esc(f.label) +
      '</h3><p>' + esc(f.url) + '</p><small>Last checked · ' + esc(f.lastCheckedAt ? new Date(f.lastCheckedAt).toLocaleString('en-IN') : 'Never') +
      '</small>' + (f.lastError ? '<p class="notice">' + esc(f.lastError) + '</p>' : '') +
      '</div><div class="row-actions">' + button('Run now', 'feed-run', '', 'button secondary', 'data-id="' + esc(f.id) + '"') +
      button('Remove', 'feed-remove', '', 'button text-button', 'data-id="' + esc(f.id) + '"') + '</div></article>').join('') + '</div>'
      : emptyState('No sources configured', 'Add an authorized feed to import listings for review.'));
}
function render() {
  renderHeader();
  const page = route();
  document.title = 'OpportunityHub — ' + (page === 'home' ? 'Discover your next opportunity' : page.split('/')[0]);
  if (['home', 'categories', 'how'].includes(page)) main.innerHTML = '<div class="container">' + hero() + categorySection() + recommendations() + discovery(true) + howSection() + '</div>';
  else if (page === 'explore') main.innerHTML = '<div class="container inner-page">' + discovery(false) + '</div>';
  else {
    let content;
    if (page.startsWith('opportunity/')) content = details(page.slice('opportunity/'.length));
    else if (page === 'saved') content = savedPage();
    else if (page === 'applications') content = applicationsPage();
    else if (page === 'calendar') content = calendarPage();
    else if (page === 'notifications') content = notificationsPage();
    else if (page === 'teams') content = teamsPage();
    else if (page === 'account') content = profilePage();
    else if (page === 'host' || page.startsWith('host/')) content = hostPage(page.slice(5));
    else if (page === 'review') content = reviewPage();
    else if (page === 'sources') content = sourcesPage();
    else content = emptyState('Page not found', 'Return to the discovery page.', link('Go home', 'home', 'button primary'));
    main.innerHTML = '<div class="container inner-page">' + content + '</div>';
  }
  if (state.data.preview) {
    const banner = document.createElement('p');
    banner.className = 'notice';
    banner.textContent = 'Demo mode. Browse, filter and save sample listings on this device. Connect a hosted database to enable accounts and shared data.';
    main.prepend(banner);
  }
  renderCompareTray();
}
function renderCompareTray() {
  document.querySelector('#compare-tray')?.remove();
  if (!state.compare.length) return;
  const tray = document.createElement('div');
  tray.id = 'compare-tray'; tray.className = 'compare-tray';
  tray.innerHTML = '<span>' + icon('compare', 19) + ' ' + state.compare.length + ' selected</span>' +
    button('Compare', 'compare-show', '', 'button primary small') + button('Clear', 'compare-clear', '', 'button text-button');
  document.body.append(tray);
}
function modal(title, content, wide = false) {
  dialog.classList.toggle('wide-dialog', wide);
  dialogContent.innerHTML = '<div class="dialog-header"><h2 id="dialog-title">' + esc(title) + '</h2>' +
    '<button type="button" class="icon-button" data-act="close" aria-label="Close dialog">' + icon('x', 20) + '</button></div>' +
    '<div class="dialog-body"><p class="form-error" role="alert" hidden></p>' + content + '</div>';
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => dialogContent.querySelector('input:not([type=checkbox]), select, textarea')?.focus());
}
function formError(message) {
  const el = dialogContent.querySelector('.form-error');
  if (el) { el.textContent = message; el.hidden = false; }
  else notify(message);
}
function authModal(mode, pending = null) {
  if (state.data.preview) {
    modal('Accounts unavailable in demo mode', '<p class="dialog-intro">The site owner needs to connect a hosted database before sign-in and registration can work. You can still explore and save sample listings.</p>');
    return;
  }
  state.pending = pending;
  const signup = mode === 'signup';
  modal(signup ? 'Create your account' : 'Sign in', '<p class="dialog-intro">' +
    (signup ? 'Save opportunities and track your applications.' : 'Access your saved opportunities and workspace.') + '</p>' +
    '<form id="auth-form" class="stack-form" data-mode="' + mode + '">' +
    (signup ? field('Full name', 'name', '', true) : '') + field('Email address', 'email', '', true, 'email') +
    '<label class="field"><span>Password</span><input name="password" type="password" required minlength="10" maxlength="128" autocomplete="' +
    (signup ? 'new-password' : 'current-password') + '"></label>' +
    (signup ? '<small class="hint">Use at least 10 characters.</small>' : '') +
    '<button class="button primary full" type="submit">' + (signup ? 'Create account' : 'Sign in') + '</button></form>' +
    '<div class="dialog-switch">' + (signup ? 'Already have an account? ' : 'New to OpportunityHub? ') +
    button(signup ? 'Sign in' : 'Create an account', signup ? 'login' : 'signup', '', 'button inline-link') + '</div>');
}
function filtersModal() {
  const f = state.filters;
  const domains = [...new Set(state.data.opportunities.map(r => r.domain))].sort();
  const countries = [...new Set(state.data.opportunities.map(r => r.country))].sort();
  modal('Filter opportunities', '<form id="filter-form" class="stack-form"><div class="form-grid">' +
    selectField('Category', 'category', categories, f.category, 'All categories') +
    selectField('Domain', 'domain', domains, f.domain, 'All domains') +
    selectField('Country', 'country', countries, f.country, 'All countries') +
    field('City or location', 'location', f.location) +
    selectField('Format', 'format', formats, f.format, 'Any format') +
    selectField('Registration fee', 'fee', ['Free', 'Paid'], f.fee, 'Any fee') +
    selectField('Funding', 'funding', funding, f.funding, 'Any funding') +
    '<label class="field"><span>Deadline</span><select name="deadline">' +
    [['', 'Active listings'], ['7', 'Next 7 days'], ['30', 'Next 30 days'], ['90', 'Next 90 days'], ['All dates', 'Include closed']].map(([v, l]) =>
      '<option value="' + v + '"' + (v === f.deadline ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '</div><div class="dialog-actions">' + button('Reset filters', 'clear-filters-modal', '', 'button secondary') +
    '<button class="button primary" type="submit">Apply filters</button></div></form>', true);
}
function trackModal(id) {
  if (!state.data.user) { authModal('login', { type: 'track', id }); return; }
  const r = find(id), a = appFor(id);
  if (!r) { notify('Listing unavailable.'); return; }
  modal(a ? 'Update application' : 'Track application', '<p class="dialog-intro">' + esc(r.title) + '</p>' +
    '<form id="track-form" data-id="' + esc(id) + '" class="stack-form">' +
    selectField('Application stage', 'stage', stages, a?.stage || 'Planned') +
    '<label class="field"><span>Notes</span><textarea name="notes" rows="4" maxlength="2000" placeholder="Add a registration ID or next steps">' +
    esc(a?.notes || '') + '</textarea></label><label class="check-label"><input type="checkbox" name="reminder"' +
    (!a || a.reminder ? ' checked' : '') + '> Include deadline on my calendar</label>' +
    '<button type="submit" class="button primary">Save application</button></form>');
}
function teamModal() {
  if (!state.data.user) { authModal('login'); return; }
  modal('Create a team', '<form id="team-form" class="stack-form">' + field('Team name', 'name', '', true) +
    '<label class="field"><span>What are you looking for?</span><textarea name="description" required maxlength="1000" rows="4"></textarea></label>' +
    '<label class="field"><span>Opportunity (optional)</span><select name="opportunityId"><option value="">General team</option>' +
    state.data.opportunities.filter(active).map(r => '<option value="' + esc(r.id) + '">' + esc(r.title) + '</option>').join('') +
    '</select></label><button type="submit" class="button primary">Create team</button></form>');
}
const csvFields = ['title', 'organization', 'category', 'domain', 'location', 'country', 'format', 'deadline',
  'fee', 'reward', 'education', 'teamSize', 'description', 'funding', 'url'];
function parseCSV(text) {
  const rows = [];
  let row = [], value = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) { row.push(value.trim()); value = ''; }
    else if ((c === '\r' || c === '\n') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value.trim()); value = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else value += c;
  }
  if (quoted) throw Error('A quoted CSV field is not closed.');
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) throw Error('The CSV needs a header and at least one data row.');
  const known = Object.fromEntries(csvFields.map(k => [k.toLowerCase(), k]));
  const headers = rows.shift().map(h => known[h.toLowerCase()]);
  const required = ['title', 'organization', 'category', 'domain', 'location', 'country', 'format',
    'deadline', 'fee', 'education', 'description', 'url'];
  if (required.some(k => !headers.includes(k))) throw Error('Missing required columns. Use the CSV template.');
  if (rows.length > 50) throw Error('Import up to 50 listings at a time.');
  return rows.map(r => Object.fromEntries(headers.flatMap((h, i) => h ? [[h, r[i] || '']] : [])));
}
function importModal() {
  modal('Import opportunities', '<p class="dialog-intro">Upload a CSV with up to 50 listings. Each listing enters the review queue.</p>' +
    '<form id="import-form" class="stack-form"><label class="field"><span>CSV file</span>' +
    '<input type="file" name="csv" accept=".csv,text/csv" required></label>' +
    button('Download CSV template', 'csv-template', '', 'button secondary') +
    '<small class="hint">Use the category and format names listed in the README. Dates use YYYY-MM-DD.</small>' +
    '<button class="button primary" type="submit">Import for review</button></form>', true);
}
function downloadTemplate() {
  const blob = new Blob([csvFields.join(',') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'opportunity-template.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function compareModal() {
  const rows = state.compare.map(find).filter(Boolean);
  const fields = [['Category', r => r.category], ['Location', r => r.location + ' · ' + r.format],
    ['Deadline', r => dateLabel(r.deadline)], ['Registration', feeLabel], ['Reward', r => r.reward || 'Not specified'],
    ['Eligibility', r => r.education], ['Team size', r => r.teamSize || 'Not specified']];
  modal('Compare opportunities', rows.length ? '<div class="table-scroll"><table class="compare-table"><thead><tr><th>Details</th>' +
    rows.map(r => '<th><a href="#opportunity/' + esc(r.id) + '" data-act="close">' + esc(r.title) + '</a></th>').join('') +
    '</tr></thead><tbody>' + fields.map(([label, fn]) => '<tr><th>' + esc(label) + '</th>' +
      rows.map(r => '<td>' + esc(fn(r)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' :
    '<p>No listings selected.</p>', true);
}
function mobileModal() {
  modal('Navigation', '<nav class="mobile-nav-list">' +
    [['home', 'Home', 'grid'], ['explore', 'Explore', 'search'], ['categories', 'Categories', 'list'], ['how', 'How it works', 'book'],
      ['saved', 'Saved', 'bookmark'], ['applications', 'Applications', 'briefcase'], ['calendar', 'Calendar', 'calendar'], ['notifications', 'Alerts', 'bell'],
      ['teams', 'Teams', 'users'], ['host', 'Host a listing', 'plus'], ['account', 'Profile', 'user']].map(([href, label, ico]) =>
      '<a href="#' + href + '" data-act="close">' + icon(ico, 20) + esc(label) + '</a>').join('') +
    (state.data.user?.role === 'admin' ? '<a href="#review" data-act="close">' + icon('shield', 20) + 'Review queue</a>' : '') +
    (!state.data.user ? button('Sign in', 'login', '', 'button primary') : '') + '</nav>');
}
function setCompare(ids) { state.compare = ids; store('hub-compare', ids); }
function setGuestSaved(ids) { state.guestSaved = ids; store('hub-saved', ids); }
async function mutate(path, body, message) {
  await request(path, body);
  await refresh();
  render();
  if (message) notify(message);
}
function openExplore(filters = {}) {
  state.filters = { ...blankFilters(), ...filters };
  navigate('explore');
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const action = el.dataset.act, id = el.dataset.id;
  if (action !== 'close') e.preventDefault();
  try {
    if (action === 'close') { state.pending = null; if (dialog.open) dialog.close(); }
    else if (action === 'login' || action === 'signup') authModal(action, state.pending);
    else if (action === 'all-categories') { state.showAllCategories = !state.showAllCategories; render(); }
    else if (action === 'category') openExplore({ category: el.dataset.value });
    else if (action === 'quick-free') openExplore({ fee: 'Free' });
    else if (action === 'quick-online') openExplore({ format: 'Online' });
    else if (action === 'quick-funded') openExplore({ funding: 'Fully funded' });
    else if (action === 'filters') filtersModal();
    else if (action === 'clear-filters-modal') { state.filters = blankFilters(); filtersModal(); }
    else if (action === 'clear-filters') { state.filters = blankFilters(); render(); }
    else if (action === 'read-alerts') {
      store(alertKey(), [...new Set([...readStore(alertKey(), []), ...alertRows().map(alertId)])]);
      render(); notify('Alerts marked as read on this device.');
    }
    else if (action === 'remove-filter') { state.filters[el.dataset.value] = ''; render(); }
    else if (action === 'view-grid' || action === 'view-list') { state.view = action === 'view-grid' ? 'grid' : 'list'; render(); }
    else if (action === 'save') {
      if (!find(id)) return;
      const add = !isSaved(id);
      if (state.data.user) await mutate('saved', { id, saved: add }, add ? 'Opportunity saved.' : 'Removed from saved.');
      else {
        setGuestSaved(add ? [...state.guestSaved, id] : state.guestSaved.filter(x => x !== id));
        render(); notify(add ? 'Saved on this device.' : 'Removed from saved.');
      }
    } else if (action === 'compare-add') {
      if (state.compare.includes(id)) setCompare(state.compare.filter(x => x !== id));
      else if (state.compare.length < 4) setCompare([...state.compare, id]);
      else { notify('Compare up to four opportunities.'); return; }
      render();
    } else if (action === 'compare-clear') { setCompare([]); render(); }
    else if (action === 'compare-show') compareModal();
    else if (action === 'track') trackModal(id);
    else if (action === 'remove-application') modal('Remove application?', '<p>This removes the tracked application and its notes.</p>' +
      '<div class="dialog-actions">' + button('Cancel', 'close', '', 'button secondary') +
      button('Remove', 'remove-confirm', '', 'button danger', 'data-id="' + esc(id) + '"') + '</div>');
    else if (action === 'remove-confirm') { await mutate('applications/remove', { id }, 'Application removed.'); dialog.close(); }
    else if (action === 'logout') {
      await mutate('auth/logout', {}, 'Signed out.');
      if (route() !== 'home') navigate('home');
    } else if (action === 'month-prev' || action === 'month-next') {
      state.month = new Date(state.month.getFullYear(), state.month.getMonth() + (action === 'month-next' ? 1 : -1), 1);
      render();
    } else if (action === 'create-team') teamModal();
    else if (action === 'import-csv') importModal();
    else if (action === 'feed-run') {
      const result = await request('feeds/run', { id });
      await refresh(); render();
      notify('Imported ' + result.imported + ', updated ' + result.updated + ', skipped ' + result.skipped + '.');
    }
    else if (action === 'feed-remove') modal('Remove source?', '<p>Existing listings will remain in the platform.</p>' +
      '<div class="dialog-actions">' + button('Cancel', 'close', '', 'button secondary') +
      button('Remove source', 'feed-remove-confirm', '', 'button danger', 'data-id="' + esc(id) + '"') + '</div>');
    else if (action === 'feed-remove-confirm') { await mutate('feeds/remove', { id }, 'Source removed.'); dialog.close(); }
    else if (action === 'csv-template') downloadTemplate();
    else if (action === 'clear-samples') modal('Remove sample listings?',
      '<p>This permanently removes all sample listings and their saved and tracked applications.</p><div class="dialog-actions">' +
      button('Cancel', 'close', '', 'button secondary') + button('Remove samples', 'confirm-clear-samples', '', 'button danger') + '</div>');
    else if (action === 'confirm-clear-samples') {
      await mutate('admin/clear-samples', {}, 'Sample listings removed.');
      dialog.close();
    }
    else if (action === 'team-request') await mutate('teams/request', { id }, 'Join request sent.');
    else if (action === 'team-accept' || action === 'team-decline') await mutate('teams/decision',
      { id, userId: el.dataset.user, accept: action === 'team-accept' }, action === 'team-accept' ? 'Member accepted.' : 'Request declined.');
    else if (action === 'approve' || action === 'reject') {
      const checked = [...document.querySelectorAll('[data-verify]')].find(x => x.dataset.verify === id)?.checked === true;
      await mutate('review', { id, action, verified: checked }, action === 'approve' ? 'Listing published.' : 'Submission rejected.');
    }
  } catch (error) { if (dialog.open) formError(error.message); else notify(error.message); }
});
document.querySelector('#mobile-menu').addEventListener('click', mobileModal);
dialog.addEventListener('cancel', () => { state.pending = null; });
document.addEventListener('change', e => {
  if (e.target.id === 'sort') { state.sort = e.target.value; render(); }
});
document.addEventListener('submit', async e => {
  const form = e.target;
  if (!['hero-search', 'listing-search', 'filter-form', 'auth-form', 'track-form', 'profile-form', 'host-form', 'team-form', 'import-form', 'feed-form'].includes(form.id)) return;
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const submit = form.querySelector('[type=submit]');
  if (submit) submit.disabled = true;
  try {
    if (form.id === 'hero-search') openExplore({ query: data.query || '' });
    else if (form.id === 'listing-search') {
      state.filters.query = data.query || '';
      if (route() === 'home') navigate('explore'); else render();
    } else if (form.id === 'filter-form') {
      state.filters = { ...state.filters, ...data };
      dialog.close();
      if (['home', 'categories', 'how'].includes(route())) navigate('explore'); else render();
    } else if (form.id === 'auth-form') {
      const pending = state.pending;
      await request('auth/' + form.dataset.mode, data);
      await refresh();
      let merged = true;
      for (const id of state.guestSaved.filter(x => find(x))) {
        try { await request('saved', { id, saved: true }); } catch { merged = false; }
      }
      if (merged) setGuestSaved([]);
      await refresh();
      state.pending = null;
      render();
      if (pending?.type === 'track') trackModal(pending.id);
      else { dialog.close(); notify(merged ? 'Signed in successfully.' : 'Signed in. Some local bookmarks could not be synced.'); }
    } else if (form.id === 'track-form') {
      await mutate('applications', { id: form.dataset.id, stage: data.stage, notes: data.notes, reminder: data.reminder === 'on' }, 'Application saved.');
      dialog.close();
    } else if (form.id === 'profile-form') await mutate('profile', data, 'Profile updated.');
    else if (form.id === 'host-form') {
      await mutate(form.dataset.id ? 'opportunities/update' : 'opportunities', { ...data, id: form.dataset.id }, 'Submitted for review.');
      if (form.dataset.id) navigate('host');
      else window.scrollTo(0, 0);
    } else if (form.id === 'team-form') {
      await mutate('teams', data, 'Team created.');
      dialog.close();
    } else if (form.id === 'import-form') {
      const file = data.csv;
      if (!file || file.size > 200000) throw Error('Choose a CSV smaller than 200 KB.');
      const rows = parseCSV(await file.text());
      await mutate('import', { rows }, rows.length + ' listings imported for review.');
      dialog.close();
    } else if (form.id === 'feed-form') {
      await mutate('feeds/add', data, 'Source added. Run it now or wait for the scheduler.');
    }
  } catch (error) { if (dialog.open) formError(error.message); else notify(error.message); }
  finally { if (submit) submit.disabled = false; }
});
window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  state.pending = null;
  render(); scrollForRoute();
});
async function init() {
  try {
    await refresh();
    state.compare = state.compare.filter(id => find(id)).slice(0, 4);
    setCompare(state.compare);
    render(); scrollForRoute();
  } catch {
    main.innerHTML = '<div class="container inner-page">' + emptyState('Could not connect', 'Make sure the Node.js server is running, then refresh this page.') + '</div>';
  }
}
init();
