const CATEGORY_IMAGES = {
  Music: '/Assets/categories/music.svg',
  Sports: '/Assets/categories/sports.svg',
  Education: '/Assets/categories/education.svg',
  Health: '/Assets/categories/health.svg',
  Technology: '/Assets/categories/technology.svg',
};

export const getEventImage = (category) =>
  CATEGORY_IMAGES[category] || '/Assets/categories/other.svg';

export const isUpcoming = (event, now = Date.now()) =>
  new Date(event.date).getTime() >= now;

// Soonest upcoming event first, then past events with the most recent first.
export const sortUpcomingFirst = (events, now = Date.now()) =>
  [...events].sort((a, b) => {
    const aUpcoming = isUpcoming(a, now);
    if (aUpcoming !== isUpcoming(b, now)) return aUpcoming ? -1 : 1;
    const difference = new Date(a.date) - new Date(b.date);
    return aUpcoming ? difference : -difference;
  });
