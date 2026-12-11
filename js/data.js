// Sample posts (realistic placeholders until the CMS exists)
window.POSTS = [
  { id: 1,  title: 'We cut our CI time from 14 minutes to 3', sum: 'Caching, parallel jobs and one embarrassing config bug that quietly cost us a month of waiting.', author: 'Aarav Shah', authors: ['Aarav Shah', 'Riya Mehta', 'Ishaan Verma'], read: 8, date: '2026-11-28', topics: ['Engineering', 'DevOps'] },
  { id: 2,  title: 'Embeddings, explained with one spreadsheet', sum: 'No maths degree needed. Just rows, columns and a little curiosity about how machines compare words.', author: 'Kabir Jain', read: 10, date: '2026-11-21', topics: ['Machine learning'] },
  { id: 3,  title: 'Designing a type system for our own blog', sum: 'Rules first, values second: how we picked every size, line height and gap on the page you are reading.', author: 'Ananya Rao', read: 6, date: '2026-11-14', topics: ['Design'] },
  { id: 4,  title: 'What we learned running hackathon infrastructure', sum: 'Two thousand users, one weekend, and a dashboard that said everything was fine until it was not.', author: 'Dev Thomas', read: 12, date: '2026-11-07', topics: ['Events', 'Engineering'] },
  { id: 5,  title: 'Shipping our first VS Code extension', sum: 'From a weekend hack to three thousand installs, and everything that broke on the way there.', author: 'Meera Iyer', read: 7, date: '2026-10-30', topics: ['Open source'] },
  { id: 6,  title: 'Why our search got ten times faster', sum: 'Moving from LIKE queries to a real search index, one careful and slightly painful step at a time.', author: 'Rohan Gupta', read: 9, date: '2026-10-23', topics: ['Engineering', 'Backend'] },
  { id: 7,  title: 'How a CPU actually runs your code', sum: 'Every program ends up as a stream of tiny instructions. We follow one all the way through the processor.', author: 'Riya Mehta', read: 11, date: '2026-10-16', topics: ['Engineering'] },
  { id: 8,  title: 'A beginner’s map of our Kubernetes cluster', sum: 'Pods, nodes and the one YAML file everyone is scared to touch, drawn as a city you can walk through.', author: 'Ishaan Verma', read: 13, date: '2026-10-09', topics: ['DevOps', 'Backend'] },
  { id: 9,  title: 'Redesigning the Winter of Code dashboard', sum: 'Forty first-time contributors, one cluttered screen, and the three questions that fixed it.', author: 'Sana Qureshi', read: 7, date: '2026-10-02', topics: ['Design', 'Events'] },
  { id: 10, title: 'Teaching a model to read our lab notes', sum: 'Fine-tuning a small model on years of messy notes, and why the boring data cleaning mattered most.', author: 'Kabir Jain', read: 14, date: '2026-09-25', topics: ['Machine learning'] },
  { id: 11, title: 'Our first year of open-source maintenance', sum: 'Issues, pull requests, burnout and the small rules that kept our side projects alive.', author: 'Meera Iyer', read: 9, date: '2026-09-18', topics: ['Open source'] },
  { id: 12, title: 'Postgres indexes, the way we wish we learned them', sum: 'B-trees as bookshelves, partial indexes as sticky notes, and the query plan that finally made sense.', author: 'Rohan Gupta', read: 10, date: '2026-09-11', topics: ['Backend'] },
  { id: 13, title: 'Building a game engine from scratch, again', sum: 'The second time is faster, cleaner and much more humbling. Notes from rewriting Rubeus.', author: 'Arjun Nair', read: 15, date: '2026-09-04', topics: ['Engineering'] },
  { id: 14, title: 'What a design critique should feel like', sum: 'How we run feedback sessions where people leave with better work, not hurt feelings.', author: 'Ananya Rao', read: 5, date: '2026-08-28', topics: ['Design'] },
  { id: 15, title: 'Cognizance 2026: the tech behind the fest', sum: 'Ticketing for twenty thousand, a live leaderboard, and a Wi-Fi network held together with hope.', author: 'Dev Thomas', read: 8, date: '2026-08-21', topics: ['Events'] },
  { id: 16, title: 'Zero-downtime deploys on a student budget', sum: 'Blue-green deploys with one small server, two config files and a lot of careful testing.', author: 'Ishaan Verma', read: 9, date: '2026-08-14', topics: ['DevOps'] },
  { id: 17, title: 'Attention is all you need, drawn by hand', sum: 'A sketchbook walk through transformers: queries, keys, values and why the arrows go where they go.', author: 'Riya Mehta', read: 12, date: '2026-08-07', topics: ['Machine learning'] },
  { id: 18, title: 'Writing docs people actually read', sum: 'Short pages, real examples and the one heading every README should start with.', author: 'Sana Qureshi', read: 6, date: '2026-07-31', topics: ['Open source', 'Design'] }
];
// More placeholder posts so the pagination has enough pages to show off (remove when real posts exist)
(function () {
  const base = window.POSTS.slice(), parts = ['Part 2', 'Part 3', 'Revisited'];
  parts.forEach((tag, k) => base.forEach((p, i) => {
    const d = new Date(p.date); d.setDate(d.getDate() - 7 * 18 * (k + 1));
    window.POSTS.push(Object.assign({}, p, { id: 100 * (k + 1) + p.id, title: `${p.title} (${tag})`, date: d.toISOString().slice(0, 10) }));
  }));
})();
window.TOPICS = ['Engineering', 'Design', 'Machine learning', 'Events', 'Open source', 'Backend', 'DevOps'];
window.SITE_PAGES = ['Projects', 'News', 'Blog', 'About', 'Contact'];

// Section headings inside each article (id, text), so search can jump straight to a section.
// Only post 1 has a written article so far.
window.POST_SECTIONS = {
  1: [['where-the-time-went', 'Where the 14 minutes went'], ['cache-what-never-changes', 'Step 1: cache what never changes'],
      ['run-tests-side-by-side', 'Step 2: run tests side by side'], ['the-bug-that-hid', 'The bug that hid for a month'],
      ['how-we-caught-it', 'How we caught it'], ['what-we-would-tell-our-past-selves', 'What we would tell our past selves']]
};
// Searches we suggest before anyone types (until real search counts exist, see search.js)
window.TRENDING = ['CI caching', 'Embeddings', 'Kubernetes', 'Type system', 'Hackathon'];
