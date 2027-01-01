import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts } from '../../lib/posts';
import { moonImage } from '../../lib/render';

const SIZES = [1400, 840];

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  return posts.flatMap(({ slug, phase }) =>
    SIZES.map((size) => ({ params: { name: `${slug}-${size}` }, props: { phase, size } })),
  );
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await moonImage(props.phase, props.size)), { headers: { 'Content-Type': 'image/webp' } });
