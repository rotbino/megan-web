import { flattenTaxonomy, effectiveAttrs } from '/tmp/my-project/megan-back/src/admin/ads-report/taxonomy-v2';
const flat = flattenTaxonomy();
const rows = flat.map(n => ({ key: n.key, name: n.name, attrs: effectiveAttrs(n.key).map(a => a.key) }));
console.log(JSON.stringify(rows));
