/* ContentDAO backed by the content tables in db/postgres/schema.sql. Runs on the server only.
   It returns exactly the shapes InMemoryContentDAO returns from src/data/contentSeed.js, so the
   rest of the app can't tell the two apart (tests/postgres.test.js checks this).

   `db` is anything with query(text, params) -> { rows }, such as a pg Pool. This file doesn't
   import pg itself, so it stays loadable in the browser. */
import { ContentDAO } from '../interfaces/ContentDAO.js';

const TIP_KINDS = { summary: 'summary', explain_self: 'explainSelf', explain_supporter: 'explainSupporter' };
const sourceOf = (r) => ({ name: r.name, url: r.url, domain: r.domain });

export class PostgresContentDAO extends ContentDAO {
  constructor(db) { super(); this.db = db; }

  async _rows(sql) { return (await this.db.query(sql)).rows; }

  async getTopics() {
    const [topics, points] = await Promise.all([
      this._rows('SELECT t.id, t.title, t.intro, t.doctor, s.name, s.url, s.domain FROM topic t JOIN source s ON s.id = t.source_id ORDER BY t.id'),
      this._rows('SELECT topic_id, text FROM topic_point ORDER BY topic_id, position')
    ]);
    const out = {};
    topics.forEach((r) => { out[r.id] = { title: r.title, intro: r.intro, points: [], doctor: r.doctor, src: sourceOf(r) }; });
    points.forEach((p) => out[p.topic_id].points.push(p.text));
    return out;
  }

  async getLibrary() {
    const [cats, articles, points, sources] = await Promise.all([
      this._rows('SELECT id, name, description FROM library_category ORDER BY position'),
      this._rows('SELECT category_id, id, title, summary, overview FROM article ORDER BY category_id, position'),
      this._rows('SELECT category_id, article_id, text FROM article_point ORDER BY category_id, article_id, position'),
      this._rows('SELECT a.category_id, a.article_id, s.name, s.url, s.domain FROM article_source a JOIN source s ON s.id = a.source_id ORDER BY a.category_id, a.article_id, a.position')
    ]);
    const byKey = new Map();
    const library = cats.map((c) => ({ id: c.id, name: c.name, desc: c.description, subs: [] }));
    const catById = new Map(library.map((c) => [c.id, c]));
    articles.forEach((r) => {
      const a = { id: r.id, title: r.title, summary: r.summary, overview: r.overview, points: [], sources: [] };
      byKey.set(r.category_id + '/' + r.id, a);
      catById.get(r.category_id).subs.push(a);
    });
    points.forEach((p) => byKey.get(p.category_id + '/' + p.article_id).points.push(p.text));
    sources.forEach((s) => byKey.get(s.category_id + '/' + s.article_id).sources.push(sourceOf(s)));
    return library;
  }

  async getStages() {
    const [stages, tips] = await Promise.all([
      this._rows('SELECT id, energy, why, feel_topic FROM stage ORDER BY id'),
      this._rows('SELECT stage_id, tip_key, kind, text FROM stage_tip ORDER BY stage_id, tip_key')
    ]);
    const out = {};
    stages.forEach((r) => { out[r.id] = { energy: r.energy, why: r.why, feelTopic: r.feel_topic, summary: {}, explainSelf: {}, explainSupporter: {} }; });
    tips.forEach((t) => { out[t.stage_id][TIP_KINDS[t.kind]][t.tip_key] = t.text; });
    return out;
  }

  async getTipLinks() {
    const out = {};
    (await this._rows('SELECT tip_key, path, label FROM tip_link ORDER BY tip_key')).forEach((r) => { out[r.tip_key] = { path: r.path, label: r.label }; });
    return out;
  }
}
