# Requirements: GhostPass CV autofill

Written in EARS notation. The extension is the system under specification.

## R1. Profile storage
1. WHEN the user opens the extension for the first time, THE extension SHALL ask for a passphrase of at least 8 characters before storing any data.
2. THE extension SHALL store the profile only as an AES-256-GCM ciphertext with a PBKDF2-SHA256 derived key.
3. IF the entered passphrase is wrong, THEN THE extension SHALL keep the vault locked and show an error.
4. WHEN the user clicks Lock, or 30 minutes pass, THE extension SHALL discard the session key.
5. THE extension SHALL NOT make any network request.

## R2. Profile content
1. THE extension SHALL store first name, last name, email, phone, date of birth, address, city, state, postal code, country, LinkedIn, GitHub and website.
2. THE extension SHALL store any number of education entries (institution, degree, field, start, end, grade) and job entries (company, title, start, end, current, responsibilities).
3. THE extension SHALL store a summary and a skills list.

## R3. Derived values
1. THE extension SHALL derive the full name from first and last name.
2. THE extension SHALL derive total experience from job dates and count overlapping jobs once.
3. WHILE a job is marked current, THE extension SHALL count it up to the current month.
4. THE extension SHALL derive the current company and title, and the institution, degree, field and graduation year, from the most recent job and education entries.

## R4. Filling forms
1. WHEN the user clicks Summon, THE extension SHALL classify each visible, enabled input, textarea and select on the active page and fill those that match a profile value.
2. THE extension SHALL NOT fill anything before the user clicks Summon.
3. THE extension SHALL NOT fill password, file, checkbox, radio or hidden inputs.
4. THE extension SHALL leave fields that already contain text unchanged, unless the user ticks Overwrite.
5. WHERE a field has an `autocomplete` token, THE extension SHALL use it ahead of label matching.
6. THE extension SHALL fill each profile key once per form.
7. WHEN a field is filled, THE extension SHALL dispatch `input` and `change` events so framework-based forms register the value.
8. WHEN a select element matches, THE extension SHALL choose the option whose text or value equals the profile value, or contains it.

## R5. Review and undo
1. WHEN fields are filled, THE extension SHALL highlight each one and show a badge with the count and a reminder to review.
2. WHEN the user clicks Banish, THE extension SHALL restore every filled field to its previous value.

## R6. Matching quality
1. THE matcher SHALL consider the label, aria-label, placeholder, and name/id of each field, and split camelCase and snake_case names.
2. IF a field mentions a company, school, user, reference or file, THEN THE matcher SHALL NOT classify it as the applicant's full name.
3. IF a field asks for the position applied for, THEN THE matcher SHALL NOT classify it as the current job title.
4. IF no rule reaches the minimum score, THEN THE extension SHALL leave the field empty.

## R7. Portability
1. WHEN the user exports, THE extension SHALL write the encrypted envelope to a JSON file.
2. WHEN the user imports a valid envelope, THE extension SHALL replace the vault and require its passphrase.
3. WHEN the user chooses Exorcise, THE extension SHALL confirm, then delete the vault and session key.

## Out of scope (v1)
QR or any network sharing, repeating "Add another" sections, iframes and shadow DOM, Chrome Web Store publication.
