-- Menstrual Manager: PostgreSQL schema.
-- Each section matches a DAO interface in src/dao/interfaces. The browser version stores the same
-- shapes in localStorage (src/dao/local/LocalStore.js).
--
--   psql -d menstrual_manager -f db/postgres/schema.sql
--   psql -d menstrual_manager -f db/postgres/seed-content.sql

BEGIN;

DROP TABLE IF EXISTS stage_tip, stage, tip_link, article_source, article_point, article, library_category,
  topic_point, topic, source, session, support_link, food_group_override, reminder, pain_peak, pain_entry, habit_food, habit_log,
  checkin_symptom, checkin, cycle_profile, account CASCADE;

-- ===================== User data =====================

-- AccountDAO
CREATE TABLE account (
  id             TEXT PRIMARY KEY,
  type           TEXT NOT NULL CHECK (type IN ('cycle', 'support')),
  username       TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,30}$'),  -- signs in with this; stored lowercase
  name           TEXT NOT NULL,                                                  -- display name
  password_hash  TEXT NOT NULL,
  password_salt  TEXT NOT NULL,
  created_on     DATE NOT NULL DEFAULT CURRENT_DATE,
  invite_code    CHAR(6) UNIQUE,
  viewing_id     TEXT REFERENCES account(id) ON DELETE SET NULL,  -- whose cycle they're looking at
  theme          TEXT NOT NULL DEFAULT 'warm' CHECK (theme IN ('warm', 'tide', 'midnight')),  -- Profile > Appearance
  shared_symptoms TEXT[],         -- symptoms close relationships may see estimates for; NULL = the defaults (model/sharing.js)
  pain_tracker   TEXT CHECK (pain_tracker IN ('period', 'any')),  -- hourly pain tracker: offered on period and nearby days, or any day; NULL = off
  dismissed_flags TEXT[] NOT NULL DEFAULT '{}'  -- health-check cards on Today closed with "Not now" (keys like 'pain-rising:2026-12-03'; model/healthCheck.js)
);

-- ProfileDAO (sign-up answers; only for 'cycle' accounts)
CREATE TABLE cycle_profile (
  account_id          TEXT PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
  age_range           TEXT,
  cycle_length        SMALLINT CHECK (cycle_length BETWEEN 18 AND 60),   -- NULL when unsure
  cycle_unsure        BOOLEAN NOT NULL DEFAULT FALSE,
  period_length       SMALLINT CHECK (period_length BETWEEN 1 AND 10),   -- NULL when unsure
  period_unsure       BOOLEAN NOT NULL DEFAULT FALSE,
  last_period_start   DATE,
  usual_flow          TEXT,
  usual_pain          TEXT,
  usual_symptoms      TEXT[] NOT NULL DEFAULT '{}',
  birth_control       TEXT,
  life_stage          TEXT,
  medications         TEXT[] NOT NULL DEFAULT '{}',
  diagnoses           TEXT[] NOT NULL DEFAULT '{}',
  goals               TEXT[] NOT NULL DEFAULT '{}',
  goal_other          TEXT NOT NULL DEFAULT '',
  calendar_connected  BOOLEAN NOT NULL DEFAULT FALSE
);

-- CheckinDAO
CREATE TABLE checkin (
  account_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day         DATE NOT NULL,
  on_period   BOOLEAN NOT NULL,
  flow        TEXT CHECK (flow IN ('Spotting', 'Light', 'Medium', 'Heavy')),
  note        TEXT NOT NULL DEFAULT '',
  ai_removed  TEXT[] NOT NULL DEFAULT '{}',   -- AI chips the person turned off
  picked      TEXT[] NOT NULL DEFAULT '{}',   -- usual symptoms they tapped
  period_start_hour SMALLINT CHECK (period_start_hour BETWEEN 0 AND 23),  -- about when the period started (first day only, optional; lines up hourly pain patterns)
  PRIMARY KEY (account_id, day)
);

CREATE TABLE checkin_symptom (
  account_id  TEXT NOT NULL,
  day         DATE NOT NULL,
  position    SMALLINT NOT NULL,
  name        TEXT NOT NULL,
  level       TEXT CHECK (level IN ('Mild', 'Moderate', 'Severe')),
  is_mood     BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (account_id, day, position),
  FOREIGN KEY (account_id, day) REFERENCES checkin(account_id, day) ON DELETE CASCADE
);

-- HabitDAO
CREATE TABLE habit_log (
  account_id      TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day             DATE NOT NULL,
  food_note       TEXT NOT NULL DEFAULT '',
  food_groups     TEXT[] NOT NULL DEFAULT '{}',
  foods_removed   TEXT[] NOT NULL DEFAULT '{}',
  medications     TEXT[] NOT NULL DEFAULT '{}',
  medication_other TEXT NOT NULL DEFAULT '',
  sleep_hours     DOUBLE PRECISION CHECK (sleep_hours BETWEEN 0 AND 24),
  exercised       TEXT CHECK (exercised IN ('Yes', 'No')),
  exercise_hours  DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (exercise_hours BETWEEN 0 AND 24),  -- minutes / 60, kept exact
  exercise_types  TEXT[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (account_id, day)
);

CREATE TABLE habit_food (
  account_id  TEXT NOT NULL,
  day         DATE NOT NULL,
  position    SMALLINT NOT NULL,
  name        TEXT NOT NULL,
  food_groups TEXT[] NOT NULL DEFAULT '{}',
  set_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (account_id, day, position),
  FOREIGN KEY (account_id, day) REFERENCES habit_log(account_id, day) ON DELETE CASCADE
);

-- PainDAO (optional hourly pain tracker, one entry per half-hour; never shared with close relationships)
CREATE TABLE pain_entry (
  account_id     TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day            DATE NOT NULL,
  hour           SMALLINT NOT NULL CHECK (hour BETWEEN 0 AND 23),   -- 0 = midnight to 1 AM
  minute         SMALLINT NOT NULL DEFAULT 0 CHECK (minute IN (0, 30)),  -- which half of the hour; both halves are kept
  level          SMALLINT NOT NULL CHECK (level BETWEEN 0 AND 10),  -- 0 none, 3 mild, 6 moderate, 9 severe
  took           TEXT[] NOT NULL DEFAULT '{}',                       -- what they took or tried (model/pain.js TRIED)
  pain_reliever  TEXT,                                               -- which pain reliever, if they said
  PRIMARY KEY (account_id, day, hour, minute)
);

-- PainDAO, "any day" mode: one number for days away from a period, the worst pain that day ('peak')
CREATE TABLE pain_peak (
  account_id     TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day            DATE NOT NULL,
  level          SMALLINT NOT NULL CHECK (level BETWEEN 0 AND 10),
  took           TEXT[] NOT NULL DEFAULT '{}',
  pain_reliever  TEXT,
  PRIMARY KEY (account_id, day)
);

-- ReminderDAO
CREATE TABLE reminder (
  account_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day         DATE NOT NULL,
  PRIMARY KEY (account_id, day)
);

-- FoodPreferenceDAO
CREATE TABLE food_group_override (
  account_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  food_name   TEXT NOT NULL,          -- lowercase
  food_groups TEXT[] NOT NULL,
  PRIMARY KEY (account_id, food_name)
);

-- LinkDAO
CREATE TABLE support_link (
  owner_id      TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  supporter_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  relationship  TEXT NOT NULL DEFAULT 'Other',
  status        TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined')),
  requested_on  DATE NOT NULL DEFAULT CURRENT_DATE,
  answered_on   DATE,
  seen          BOOLEAN NOT NULL DEFAULT TRUE,   -- FALSE until the supporter acknowledges an answer
  shared_symptoms TEXT[],                        -- symptoms this supporter may see estimates for, chosen at approval; NULL = the owner's starting list
  PRIMARY KEY (owner_id, supporter_id),
  CHECK (owner_id <> supporter_id)
);
CREATE INDEX support_link_supporter ON support_link(supporter_id);

-- Server sign-in sessions (server/sessions.js). The browser holds the token in an HttpOnly cookie;
-- only its SHA-256 hash is stored, so a copy of this table can't be used to sign in.
CREATE TABLE session (
  token_hash  TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX session_account ON session(account_id);

-- ===================== Content (ContentDAO) =====================

CREATE TABLE source (
  id      SERIAL PRIMARY KEY,
  name    TEXT NOT NULL,
  url     TEXT NOT NULL UNIQUE,
  domain  TEXT NOT NULL
);

-- Short topic pages opened from "See more" on the Calendar.
CREATE TABLE topic (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  intro      TEXT NOT NULL,
  doctor     TEXT NOT NULL,
  source_id  INT NOT NULL REFERENCES source(id)
);
CREATE TABLE topic_point (
  topic_id  TEXT NOT NULL REFERENCES topic(id) ON DELETE CASCADE,
  position  SMALLINT NOT NULL,
  text      TEXT NOT NULL,
  PRIMARY KEY (topic_id, position)
);

-- Library
CREATE TABLE library_category (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  position     SMALLINT NOT NULL UNIQUE
);
CREATE TABLE article (
  category_id  TEXT NOT NULL REFERENCES library_category(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  title        TEXT NOT NULL,
  summary      TEXT NOT NULL,
  overview     TEXT NOT NULL,
  position     SMALLINT NOT NULL,
  PRIMARY KEY (category_id, id)
);
CREATE TABLE article_point (
  category_id  TEXT NOT NULL,
  article_id   TEXT NOT NULL,
  position     SMALLINT NOT NULL,
  text         TEXT NOT NULL,
  PRIMARY KEY (category_id, article_id, position),
  FOREIGN KEY (category_id, article_id) REFERENCES article(category_id, id) ON DELETE CASCADE
);
CREATE TABLE article_source (
  category_id  TEXT NOT NULL,
  article_id   TEXT NOT NULL,
  position     SMALLINT NOT NULL,
  source_id    INT NOT NULL REFERENCES source(id),
  PRIMARY KEY (category_id, article_id, position),
  FOREIGN KEY (category_id, article_id) REFERENCES article(category_id, id) ON DELETE CASCADE
);

-- Per-stage tips (p1, p2, fol, ov, early, late)
CREATE TABLE stage (
  id          TEXT PRIMARY KEY,
  energy      SMALLINT NOT NULL CHECK (energy BETWEEN 1 AND 5),
  why         TEXT NOT NULL,
  feel_topic  TEXT NOT NULL REFERENCES topic(id)
);
CREATE TABLE stage_tip (
  stage_id  TEXT NOT NULL REFERENCES stage(id) ON DELETE CASCADE,
  tip_key   TEXT NOT NULL,                -- feel, eat, move, sleep, help, snack, together, supplies, checkin, plans
  kind      TEXT NOT NULL CHECK (kind IN ('summary', 'explain_self', 'explain_supporter')),
  text      TEXT NOT NULL,
  PRIMARY KEY (stage_id, tip_key, kind)
);

-- Where each tip row's "Read more" link goes.
CREATE TABLE tip_link (
  tip_key  TEXT PRIMARY KEY,
  path     TEXT NOT NULL,   -- e.g. 'basics/products'
  label    TEXT NOT NULL
);

COMMIT;
