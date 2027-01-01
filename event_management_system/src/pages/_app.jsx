import React, { StrictMode } from 'react';
import PropTypes from 'prop-types';
import Head from 'next/head';
import localFont from 'next/font/local';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import theme from '@/ThemeProvider/ThemeProvider';
import '../styles/globals.css';

// Font files live in src/fonts, so a build never depends on Google Fonts. Exposed as CSS variables that the
// theme's fontFamily strings reference via var(--font-heading/--font-body).
// The variables are declared on :root (not a wrapper div) so that MUI content
// portaled to document.body — Menu, Dialog, Popover, Tooltip, Select — still
// resolves them instead of silently falling back to the browser default serif.
const bricolage = localFont({
  src: '../fonts/bricolage-grotesque-latin.woff2',
  weight: '700 800',
  display: 'swap',
  variable: '--font-heading',
});

// Loaded as a variable font (no `weight` array) so that the 600/700/800 weights
// used by buttons, sticker chips and card titles resolve to real faces instead
// of being synthesized into faux-bold by the browser.
const dmSans = localFont({
  src: '../fonts/dm-sans-latin.woff2',
  weight: '100 1000',
  display: 'swap',
  variable: '--font-body',
});

function MyApp({ Component, pageProps }) {
  return (
    <StrictMode>
      <Head>
        <title>GatherHub | Find and host local events</title>
        <meta
          name="description"
          content="Find local meetups, workshops and block parties, RSVP, and host your own events with GatherHub."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </Head>
      {/* Single Material UI theme. Joy UI has been fully removed from the app,
          so the former Material + Joy coexistence bridge (a themeId-keyed theme
          object nesting a second CssVars provider) is no longer needed. */}
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <GlobalStyles
          styles={{
            ':root': {
              '--font-heading': bricolage.style.fontFamily,
              '--font-body': dmSans.style.fontFamily,
            },
          }}
        />
        <Component {...pageProps} />
      </ThemeProvider>
    </StrictMode>
  );
}

MyApp.propTypes = {
  Component: PropTypes.elementType.isRequired,
  pageProps: PropTypes.object.isRequired,
};

export default MyApp;
