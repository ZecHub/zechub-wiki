<a href="https://github.com/zechub/zechub/edit/main/site/Privacy_Tools/PGP_Encryption.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>


# Pretty Good Privacy (PGP)

Pretty Good Privacy (PGP) is a cryptographic software package that provides secure communication over insecure channels. PGP uses a combination of encryption and digital signatures to ensure that only the intended recipient can read a message and that the sender is who they say they are.

> **Know the limits.** PGP encrypts the body of a message and any attachments. It does not hide who is writing to whom, or the subject line, and it does not give forward secrecy: anyone who later gets your private key can read old messages saved to disk. For live chat, see [Secure Messengers](/privacy-tools/secure-messengers).

## Tools

| Tool | Platform | Notes |
| --- | --- | --- |
| [GnuPG](https://gnupg.org/) | Linux, macOS, Windows | The free, open-source reference implementation. On Windows it comes with [Gpg4win](https://www.gpg4win.org/), on macOS with [GPG Suite](https://gpgtools.org/). |
| [Thunderbird](https://www.thunderbird.net/) | Windows, macOS, Linux | OpenPGP support is built in since version 78, so no extra software is needed. |
| [Mailvelope](https://mailvelope.com/) | Chrome, Edge, Firefox | Free, open-source browser add-on that adds PGP to webmail such as Gmail. |

More options are listed at [openpgp.org/software](https://www.openpgp.org/software/).

![PGP Tools](/content-images/44984a75-800a-4f7a-94a5-88827e39b431-c66ef53a2b.webp)

## Generate your keys

PGP works with a key pair: a **public key** you share, and a **private key** you keep secret.

<PointList>

<PointItem n="1" title="Open your PGP software">

Use one of the tools above.

</PointItem>

<PointItem n="2" title="Create a new key">

Click **Generate Key** and enter your name and email address.

</PointItem>

<PointItem n="3" title="Choose the key type">

Accept the modern default (Curve25519) if your software offers it. If you pick RSA, use at least 3072 bits; 4096 is common. A longer key is stronger, but only up to that point.

</PointItem>

<PointItem n="4" title="Protect it with a passphrase">

Click **Generate**. The passphrase you set encrypts your private key on disk, so make it long and unique.

</PointItem>

</PointList>

![Generate Keys](/content-images/15721ce1-0a77-4ebe-87f4-33e1455f2a40-7699b1771d.webp)

## Use PGP for email

To write to someone, you need their **public key**. Your PGP tool uses it to encrypt the message, and the result is unreadable to anyone without the recipient's **private key**. The recipient decrypts it with their own private key.

![PGP Email](/content-images/dafb761d-f399-40c9-9323-526ba3bd0bc4-98503ad98b.webp)

### Encrypt an email

1. Open your PGP software and the email you want to encrypt.
2. Select the recipient's public key.
3. Click **Encrypt**.

![Encrypt Email](/content-images/a06cd9da-8bc8-45e0-ae2b-83e45aa8163e-6edd4a03ea.webp)

![Encryption Flow](/content-images/da1499e9-fc87-46b2-93ed-28d43cf1fd86-86fdc87d10.webp)

### Decrypt an email

1. Open your PGP software and the encrypted email.
2. Click **Decrypt**.
3. Enter your passphrase. Your private key stays in your keyring; you do not paste it anywhere.

![Decrypt Email](/content-images/beae714c-020f-4c1e-aa4f-3dd9430670cc-1e9d38f1ef.webp)

## Best practices

- **Keep your private key safe.** It is the most important part of the pair. Anyone who gets it can read every message encrypted to your public key.
- **Protect it with a strong passphrase.** The passphrase is what stops someone who copies your key file from using it.
- **Share your public key with people you trust**, directly or through a PGP keyserver, and check its fingerprint with the owner by another channel before you rely on it.
- **Make a revocation certificate** when you create the key and store it offline, so you can retire the key if it is lost or stolen.
- **Keep your software up to date.** Updates fix bugs and security issues.

![Best Practices 1](/content-images/39a6fae4-a9a1-4061-a97c-4a9b975f6383-eced005c8b.webp)

![Best Practices 2](/content-images/6c15d6bb-556b-4ff5-b647-3363c8cbb8fd-50ca49a070.webp)

## Where PGP shows up in Zcash

PGP is also how some Zcash software releases are signed. The [verification guide](/guides/verifying-zcash-releases) shows how to check a GPG signature before you run a download.
