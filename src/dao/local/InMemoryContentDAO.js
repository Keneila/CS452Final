/* Serves content from src/data/contentSeed.js. This is the browser stand-in for the content
   tables in PostgreSQL (db/postgres/seed-content.sql is generated from the same seed). */
import { ContentDAO } from '../interfaces/ContentDAO.js';
import * as seed from '../../data/contentSeed.js';
import { copy } from './LocalStore.js';

export class InMemoryContentDAO extends ContentDAO {
  constructor(source) { super(); this.source = source || seed; }
  async getTopics() { return copy(this.source.TOPICS); }
  async getLibrary() { return copy(this.source.LIBRARY); }
  async getStages() { return copy(this.source.STAGES); }
  async getTipLinks() { return copy(this.source.TIP_LINKS); }
}
