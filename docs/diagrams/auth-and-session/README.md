# Authentication and session

![Authentication and session](./auth-and-session.svg)

The browser sends login details to the Next.js host. The host passes them to Strapi, which checks the account and returns a short-lived access token plus a refresh token. Next.js seals both tokens inside one encrypted, HTTP-only cookie. Browser scripts cannot read that cookie.

An invitation follows a separate entry path. Strapi claims the invitation once, then creates the user, membership, session, and audit record in one database transaction. Two requests cannot use the same invitation successfully.

When the access token expires, the host uses the refresh token to rotate the session. Requests arriving together share the same refresh result for 30 seconds, which avoids racing the token rotation. Logout asks Strapi to end the token family and then clears the host cookie.

## When something goes wrong

- Invalid or altered session cookies are treated as missing sessions.
- A failed refresh clears the local session and sends the person back to login.
- An expired, accepted, or already claimed invitation cannot create an account.
- Safe return paths prevent login and refresh routes from redirecting to an outside site.

## Code

- [Session cookie encryption](../../../host/lib/auth/session.ts)
- [Strapi authentication client](../../../host/lib/auth/strapi.ts)
- [Login route](../../../host/app/api/auth/login/route.ts)
- [Refresh route](../../../host/app/api/auth/refresh/route.ts)
- [Logout route](../../../host/app/api/auth/logout/route.ts)
- [One-time invitation transaction](../../../cms/src/utils/dashboard-invitations.ts)

[Open the SVG](./auth-and-session.svg) · [Open the editable Excalidraw source](./auth-and-session.excalidraw.json)

