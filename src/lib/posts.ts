import { getCollection } from 'astro:content';
import { describePhase, phaseOnDate } from './phase';

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

/** Every essay, newest first, with the moon from its publication date. */
export async function getPosts() {
  const entries = await getCollection('thoughts');
  return entries
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .map((entry) => {
      const phase = phaseOnDate(entry.data.date);
      return {
        entry,
        slug: entry.slug,
        href: `/thoughts/${entry.slug}`,
        title: entry.data.title.replace(/'/g, '’'),
        year: String(entry.data.date.getUTCFullYear()),
        date: formatDate(entry.data.date),
        phase,
        moon: describePhase(phase),
      };
    });
}
