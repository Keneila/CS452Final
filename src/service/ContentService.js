/* App content (Library, topics, per-stage tips), loaded once through the ContentDAO.
   load() returns a Content object whose lookups are synchronous, so views can use it directly. */

export const ENERGY_WORDS = ['', 'Very low', 'Low', 'Moderate', 'Good', 'High'];

/** Library article and display name for each phase. */
const PHASE_ARTICLE = { Period: 'menstrual', Follicular: 'follicular', 'Ovulation window': 'ovulation', Luteal: 'luteal' };

export class Content {
  constructor({ topics, library, stages, tipLinks }) {
    this.topics = topics;
    this.library = library;
    this.stages = stages;
    this.tipLinks = tipLinks;
  }

  topic(id) { return this.topics[id] || null; }

  /** Tips for a stage (p1, p2, fol, ov, early, late). */
  stage(st) { return this.stages[st]; }

  /** The longer "Why" text for each row. Supporters get third-person versions where they exist. */
  explanations(st, forSupporter) {
    const s = this.stages[st];
    return forSupporter ? Object.assign({}, s.explainSelf, s.explainSupporter) : s.explainSelf;
  }

  /** The phase's Library article id and short name, e.g. { id: 'menstrual', name: 'menstrual' }. */
  phaseArticle(phase) { return { id: PHASE_ARTICLE[phase], name: PHASE_ARTICLE[phase] }; }

  /** Where a row's "Read more" goes: [library path, label]. */
  tipLink(key, phase) {
    const l = this.tipLinks[key];
    if (l) return [l.path, l.label];
    const a = this.phaseArticle(phase);
    return ['phases/' + a.id, 'the ' + a.name + ' phase'];
  }

  /** Finds a Library category (and article) by id. */
  find(catId, subId) {
    let cat = null, sub = null, idx = 0;
    this.library.forEach((c, i) => { if (c.id === catId) { cat = c; idx = i; } });
    if (cat) cat.subs.forEach((x) => { if (x.id === subId) sub = x; });
    return { cat, sub, idx };
  }
}

export class ContentService {
  constructor(f) { this.dao = f.getContentDAO(); this.cache = null; }

  async load() {
    if (this.cache) return this.cache;
    const [topics, library, stages, tipLinks] = await Promise.all([this.dao.getTopics(), this.dao.getLibrary(), this.dao.getStages(), this.dao.getTipLinks()]);
    return (this.cache = new Content({ topics, library, stages, tipLinks }));
  }
}
