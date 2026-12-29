// Six seconds out of the sample video: enough to try the whole way from pictures and sound to the file. Run in the project folder.
import { join } from 'node:path';

const promo = join(process.cwd(), 'promo');
const story = (await import(join(promo, 'story.js'))).default;
const scene = (kind, from) => ({ ...story.scenes.find((one) => one.kind === kind), from });
await Bun.write(join(promo, 'short.js'), `export default ${JSON.stringify({ ...story, length: 6, scenes: [scene('hook', 0), scene('phone', 1), scene('end', 4)] })};\n`);
