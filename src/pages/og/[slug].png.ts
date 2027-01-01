import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts } from '../../lib/posts';
import { shareImage } from '../../lib/render';

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  return posts.map(({ slug, title, phase }) => ({ params: { slug }, props: { title, phase } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await shareImage(props.title, props.phase)), { headers: { 'Content-Type': 'image/png' } });
