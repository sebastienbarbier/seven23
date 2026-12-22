# Encryption

Seven23 utilizes robust encryption mechanisms to safeguard user data confidentiality. This document outlines the core cryptographic concepts and libraries employed to achieve this goal.

## Dependencies

The project uses the recommended [`panva/jose`](https://github.com/panva/jose) library. This library leverage the browser’s native encryption capabilities to ensure a smooth and secure user experience.

## Secret Key

The master key is a random 256-bit value generated in the browser. Legacy data is re-encrypted under a new random key after the old password proves it can decrypt an existing blob. The browser converts everything in memory, then sends the wrapped new key and all converted values in one request (`POST /api/v1/vault/migrate/`). The server saves all of it or nothing, and refuses when the data changed meanwhile, so an interrupted conversion leaves the data under the previous key.

The key is imported as a non-extractable AES-KW key and stored in IndexedDB for this device. It is not written to localStorage. Sign-out deletes that device key. The recovery key is shown once and is not stored on the device.

A QR handoff encrypts the key with a pairing code for 60 seconds. The QR image does not contain the raw key.

The server still receives account currency ids, category ids, and a placeholder account name. The real account name is stored inside the encrypted preferences. Transaction amounts and notes stay inside the encrypted blob.

The Shellui host and the budget app share one origin so static hosting (GitHub Pages, Caddy, and the Docker image) can iframe `/app/` without a separate auth backend. `bffAuth` stays off because those hosts have no `/api/auth`. The access token is held in memory for the session and is not written to localStorage. A script that runs on `/` can reach `/app/`, and the reverse is also true, so the host refuses to be framed by other sites.

:::{note}
Save the recovery key. Without a recovery key, a passkey, or the vault passphrase, the encryption key cannot be restored.
:::

## JWK

The secret key is used to generate a [JSON Web Key (JWK)](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/importKey#json_web_key) enforcing encryption with `A256KW`. It also use the [`AES-KW`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/wrapKey#aes-kw) algorithm for key wrapping.

## JWE

Seven23 leverages the generated JWK for both encryption and decryption processes. The chosen algorithm combination, `"A128CBC-HS256"`, offers a well-balanced approach, prioritizing both security and performance:

- `A128CBC`: This refers to the Advanced Encryption Standard (AES) in Cipher Block Chaining (CBC) mode. It's a widely adopted and secure symmetric encryption algorithm.
- `HS256`: This indicates the use of HMAC-SHA256 for message authentication. This ensures data integrity throughout the encryption and decryption processes.

## Commitment to Security

We continuously evaluate and improve our security practices to stay ahead of evolving threats. Feel free to contribute to our ongoing security efforts by reporting any potential vulnerabilities you discover.
