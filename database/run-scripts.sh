#!/bin/bash
# Runs scripts 01 to 05 in order (used by the db-init service in docker-compose).
# All of them are idempotent. 06 (bulk data) is optional and left out.
set -e

SERVER="${SERVER:-sqlserver}"
SA_PASSWORD="${SA_PASSWORD:?set SA_PASSWORD}"

for number in 01 02 03 04 05; do
  for script in /scripts/"${number}"_*.sql; do
    echo "Running ${script}"
    /opt/mssql-tools18/bin/sqlcmd -S "${SERVER}" -U sa -P "${SA_PASSWORD}" -C -b -i "${script}"
  done
done

echo "Database ready."
