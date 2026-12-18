# dsh-pagination-doctor

Zero-token API pagination, batch fan-out & password-hash DoS auditor for JS/TS, Python and SQL: flags unclamped limit/take queries, deep OFFSET scans, non-deterministic timestamp ordering lacking tie-breakers, unbounded req.body array loops, and uncapped bcrypt/argon2 password bytes, plus a keyset cursor generator.

Built for **DeepSeek Harness (`dsh`)**: zero npm dependencies, zero LLM tokens, owner-only API routes.

## Agent tools

- `pagination_doctor_scan`: Scan JS/TS, Python and SQL handlers for unclamped page limits, deep offsets, non-deterministic ordering, unbounded batch loops, and uncapped password hashing inputs.
- `pagination_doctor_generate_cursor`: Generate HMAC-authenticated keyset cursors, clamped page limits, batch caps, and 72-byte password guards from 'sortField=createdAt tieBreaker=id maxLimit=100 defaultLimit=25'.

## Develop

```bash
npm run check
```

## License

MIT
