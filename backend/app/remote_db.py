"""DB-API adapter for an AIRTIGHT store backed by remote libSQL."""

import sqlite3

import libsql


class RemoteCursor:
    def __init__(self, cursor):
        self.cursor = cursor

    @property
    def lastrowid(self):
        return self.cursor.lastrowid

    def _row(self, row):
        if row is None:
            return None
        columns = (item[0] for item in self.cursor.description)
        return dict(zip(columns, row))

    def fetchone(self):
        return self._row(self.cursor.fetchone())

    def fetchall(self):
        return [self._row(row) for row in self.cursor.fetchall()]


class RemoteConnection:
    def __init__(self, url, auth_token):
        self.connection = libsql.connect(database=url, auth_token=auth_token)

    def execute(self, statement, parameters=()):
        return RemoteCursor(self.connection.execute(statement, tuple(parameters)))

    def executescript(self, script):
        # Split only at complete SQLite statements, including quoted semicolons.
        statement = ""
        for char in script:
            statement += char
            if char == ";" and sqlite3.complete_statement(statement):
                self.connection.execute(statement)
                statement = ""
        if statement.strip():
            self.connection.execute(statement)

    def commit(self):
        self.connection.commit()

    def rollback(self):
        self.connection.rollback()

    def close(self):
        self.connection.close()
