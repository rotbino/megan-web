/**
 * ── مونگوی آزمایشی in-memory برای تست موتور مهاجرت (دور ۵) ────────────────────
 * فقط سطح APIای که scripts/migrate-images.mjs استفاده می‌کند را پیاده می‌کند:
 * find(filter,{projection}).sort().limit().toArray()/next() · countDocuments ·
 * listCollections · updateOne($set | $map pipeline) · updateMany(arrayFilters)
 * داده‌ها در MIG_MOCK_DB_PATH (JSON) ذخیره می‌شوند تا هارنسِ والد بتواند بعد از
 * خروج پروسه ادعاها را روی وضعیت نهایی DB بزند. فقط برای تست — پروداکشن نه.
 */
const fs = require('node:fs');
const path = require('node:path');

const DB_PATH = process.env.MIG_MOCK_DB_PATH || path.join(__dirname, 'migtest-tmp', 'mock-db.json');

function loadDb() {
  try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { return {}; }
}
function persist(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH + '.tmp', JSON.stringify(db));
  fs.renameSync(DB_PATH + '.tmp', DB_PATH);
}

const str = (v) => (v && typeof v === 'object' && typeof v.toString === 'function' && v.constructor?.name === 'ObjectId' ? v.hex : String(v));

class ObjectId {
  constructor(v) { this.hex = String(v); }
  toString() { return this.hex; }
  inspect() { return this.hex; }
}

function cmp(a, b) {
  const na = Number(a), nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb) && String(na) === String(a) && String(nb) === String(b)) return na - nb;
  const sa = str(a), sb = str(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function matches(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, rhs] of Object.entries(cond)) {
        const dv = doc[k];
        if (op === '$gt' && !(cmp(dv, rhs) > 0)) return false;
        if (op === '$gte' && !(cmp(dv, rhs) >= 0)) return false;
        if (op === '$lt' && !(cmp(dv, rhs) < 0)) return false;
        if (op === '$lte' && !(cmp(dv, rhs) <= 0)) return false;
        if (op === '$in' && !rhs.map(String).includes(String(dv))) return false;
        if (op === '$ne' && String(dv) === String(rhs)) return false;
      }
    } else if (String(doc?.[k]) !== String(cond)) {
      return false;
    }
  }
  return true;
}

function project(doc, projection) {
  if (!projection || Object.keys(projection).length === 0) return doc;
  const out = { _id: doc._id };
  for (const k of Object.keys(projection)) if (k !== '_id' && k in doc) out[k] = doc[k];
  return out;
}

class Cursor {
  constructor(docs) { this.docs = docs; this._sort = null; this._limit = Infinity; }
  sort(spec) { this._sort = spec; return this; }
  limit(n) { this._limit = n; return this; }
  _materialize() {
    let ds = [...this.docs];
    if (this._sort) {
      for (const [f, dir] of Object.entries(this._sort)) {
        ds.sort((a, b) => cmp(a[f], b[f]) * dir);
      }
    }
    if (Number.isFinite(this._limit)) ds = ds.slice(0, this._limit);
    return ds;
  }
  async toArray() { return this._materialize(); }
  async next() { return this._materialize()[0] ?? null; }
}

class Collection {
  constructor(name, db) { this.name = name; this.db = db; }
  _docs() { return (this.db.data[this.name] = this.db.data[this.name] || []); }
  find(filter = {}, opts = {}) { return new Cursor(this._docs().filter((d) => matches(d, filter)).map((d) => project(d, opts.projection))); }
  async countDocuments(filter = {}) { return this._docs().filter((d) => matches(d, filter)).length; }
  async updateOne(filter, update) {
    const docs = this._docs();
    const i = docs.findIndex((d) => matches(d, filter));
    if (i < 0) return { modifiedCount: 0, matchedCount: 0 };
    const doc = docs[i];
    if (Array.isArray(update)) {
      // update pipeline — شکل $map جایگزینی عناصر آرایه (applySubstitutions)
      const stage = update[0]?.['$set'] || {};
      for (const [field, expr] of Object.entries(stage)) {
        if (expr && typeof expr === 'object' && '$map' in expr) {
          const srcField = String(expr['$map'].input).replace(/^\$/, '');
          const cond = expr['$map'].in['$cond'];
          const oldV = cond[0]['$eq'][1];
          const newV = cond[1];
          doc[srcField] = (doc[srcField] || []).map((x) => (String(x) === String(oldV) ? newV : x));
        } else {
          doc[field] = expr;
        }
      }
    } else if (update && update.$set) {
      for (const [k, v] of Object.entries(update.$set)) doc[k] = v;
    }
    persist(this.db.data);
    return { modifiedCount: 1, matchedCount: 1 };
  }
  async updateMany(filter, update, opts = {}) {
    const docs = this._docs();
    let n = 0;
    for (const doc of docs) {
      if (!matches(doc, filter)) continue;
      const arrKey = Object.keys(update.$set || {})[0] || '';
      if (opts?.arrayFilters && arrKey.includes('.$[')) {
        // شکل `${field}.$[e]` — عنصر آرایهٔ برابر با e
        const field = arrKey.split('.$[')[0];
        const newV = update.$set[arrKey];
        const eVal = opts.arrayFilters[0]?.e;
        if (Array.isArray(doc[field])) {
          doc[field] = doc[field].map((x) => (String(x) === String(eVal) ? newV : x));
          n++;
        }
      } else if (update.$set) {
        for (const [k, v] of Object.entries(update.$set)) doc[k] = v;
        n++;
      }
    }
    if (n) persist(this.db.data);
    return { modifiedCount: n, matchedCount: n };
  }
}

class Db {
  constructor() { this.data = loadDb(); }
  listCollections() {
    return { toArray: async () => Object.keys(this.data).map((name) => ({ name })) };
  }
  collection(name) { return new Collection(name, this); }
}

class MockMongoClient {
  constructor() { this.dbh = null; }
  async connect() { this.dbh = new Db(); return this; }
  db() { return this.dbh || (this.dbh = new Db()); }
  async close() {}
}

module.exports = { MongoClient: MockMongoClient, ObjectId };
