# Customer Registration Design

## Goal

Simplify customer registration by removing the public username field, requiring
real contact information, validating password confirmation immediately, and
preserving non-sensitive form values after server-side errors.

## Design

- Customers register with email, password, real name, company, and phone.
- The existing `users.username` column remains unchanged. Registration generates
  an opaque, unique internal username that is never shown to the customer.
- Login accepts either an employee username or a customer email through one
  identifier field.
- The registration form is a Fresh island so it can compare the two password
  fields while the customer types. A mismatch is shown inline and prevents
  submission.
- Server-side validation remains authoritative. Phone, email, password, real
  name, and company are required.
- On a server-side error, email, real name, company, and phone are rendered back
  into the form. Password fields are deliberately cleared.
- Existing employee accounts and username-based login remain compatible.

## Error Handling

Duplicate email errors refer only to the email address. Validation errors return
the registration page with the submitted non-sensitive values. Database and
unexpected registration failures retain the existing generic error behavior.

## Testing

Playwright coverage verifies that username is absent, phone is required,
password mismatch feedback appears immediately, submitted values survive a
server-side duplicate-email error, customers can register without a username,
and the resulting account can log in with email.
