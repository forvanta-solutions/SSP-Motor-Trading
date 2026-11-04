-- Migration number: 0002 	 2026-12-01T18:04:55.525Z
CREATE TABLE users (
    id TEXT PRIMARY KEY NOT NULL,

    full_name TEXT NOT NULL,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,

    role TEXT NOT NULL CHECK (
        role IN (
            'admin',
            'ceo',
            'manager',
            'staff',
            'representative'
        )
    ),

    is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1)),

    must_change_password INTEGER NOT NULL DEFAULT 1
        CHECK (must_change_password IN (0, 1)),

    session_version INTEGER NOT NULL DEFAULT 1,

    created_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TEXT
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(is_active);