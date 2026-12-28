import { createMockSpotify } from '../dist/testing.js';
import { createPkce } from '../dist/index.js';
const { client } = createMockSpotify();
const [track] = await client.tracks.getMany(['abc']);
const { codeChallenge } = await createPkce();
if (track.uri !== 'spotify:track:abc' || codeChallenge.length !== 43) throw new Error('smoke test failed');
console.log('ok');
