#!/usr/bin/env bash
# Runs the RLS test suite against a throwaway LOCAL Postgres (never a real Supabase project).
# Needs a Postgres server and the roles `anon` and `authenticated` (create once: CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;)
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
psql -q -c 'drop database if exists tb_test' -c 'create database tb_test' postgres
D="psql -q -v ON_ERROR_STOP=1 -d tb_test"
$D -f 00_supabase_shim.sql
for f in ../migrations/*.sql; do $D -f "$f" >/dev/null; done
psql -q -d tb_test -f 01_rls_tests.sql >/dev/null 2>&1 || true
psql -d tb_test -A -t -c "select case when pass then 'PASS' else 'FAIL' end || '  ' || name from results order by n"
psql -d tb_test -A -t -c "select count(*) filter (where pass) || ' passed, ' || count(*) filter (where not pass) || ' failed' from results"
