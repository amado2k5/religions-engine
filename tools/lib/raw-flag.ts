// "--raw <folder>" of a tool: the harvest of the country, in the place of "raw" in museum.json. It is imported before every other
// module of the tool, because tools/lib/paths.ts reads the folder once, when it is loaded.
import '../safety/guard.ts';

const at = process.argv.indexOf('--raw');
if (at >= 0) {
  const folder = process.argv[at + 1];
  if (!folder || folder.startsWith('--')) { console.error('--raw needs a folder'); process.exit(2); }
  process.env.MUSEUM_RAW = folder;
  process.argv.splice(at, 2);
}
