// Extra details for the article page. Only post 1 has a full article written so far.
// Other posts show their own title, author and summary, and share this sample body until real posts exist.
window.ARTICLE_EXTRA = {
  1: {
    authors: ['Aarav Shah', 'Riya Mehta', 'Ishaan Verma'],
    subtitle: 'Caching, parallel jobs and one embarrassing config bug that quietly cost us a month of waiting.',
    takeaways: [
      'Our CI took 14 minutes for every pull request. Most of that time was spent installing the same packages again and again.',
      'Caching dependencies saved 6 minutes. Splitting tests into 4 parallel jobs saved another 4.',
      'One wrong cache key meant the cache never worked for a month. We now check the cache hit rate on a dashboard.'
    ]
  }
};

// Short role, shown under each author's name
window.AUTHOR_ROLES = {
  'Aarav Shah': 'Backend, Placement Portal', 'Riya Mehta': 'Systems, Rubeus', 'Ishaan Verma': 'DevOps lead',
  'Kabir Jain': 'ML, Lab notes bot', 'Ananya Rao': 'Design lead', 'Dev Thomas': 'Infra, Cognizance',
  'Meera Iyer': 'Open source', 'Rohan Gupta': 'Backend, Search', 'Sana Qureshi': 'Design, Docs', 'Arjun Nair': 'Game engine'
};

// Find a post by id. Placeholder copies (101, 205 …) fall back to the original post's extras.
window.findPost = function (id) {
  const p = window.POSTS.find(x => x.id === id) || window.POSTS[0];
  const extra = window.ARTICLE_EXTRA[p.id] || window.ARTICLE_EXTRA[p.id % 100] || {};
  return Object.assign({ authors: [p.author], subtitle: p.sum, takeaways: null }, extra, extra.authors ? {} : { authors: [p.author] }, { post: p });
};
