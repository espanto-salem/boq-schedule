
import { importMspdi, exportMspdi, exportXer, cleanProjectName } from '../src/interop';
const xml = await (await fetch('his.xml')).text();
const r = importMspdi(xml);
const dirty = `${r.name}.xml`;
const out = exportMspdi(r.project, dirty);
const nameTag = (/<Name>([^<]*)<\/Name>/.exec(out) || [])[1] || '';
const titleTag = (/<Title>([^<]*)<\/Title>/.exec(out) || [])[1] || '';
const xer = exportXer(r.project, dirty);
const short = (/proj_short_name\s*\n?([^\n\t]*)/.exec(xer) || [])[1] || '';
const xerLine = xer.split('\n').find((l) => l.includes('proj_short_name')) || '';
(window as any).__exp = { importedName: r.name, givenToExport: dirty, xmlName: nameTag, xmlTitle: titleTag, clean: cleanProjectName(dirty), xerHasExt: /\.xml/.test(xerLine), xerShort: (short || '').slice(0, 40) };
