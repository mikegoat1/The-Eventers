import React, { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import * as cookie from 'cookie';
import jwt from 'jsonwebtoken';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import axios from '../../lib/axios';
import Link from 'next/link';
import { isUpcoming, sortUpcomingFirst } from '@/utils/events';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';

// Block Party sticker surface: white fill, chunky ink border, hard offset shadow.
const stickerSurface = (theme) => ({
  backgroundColor: theme.palette.background.paper,
  borderRadius: `${theme.shape.borderRadius}px`,
  border: theme.custom.surfaceBorder,
  boxShadow: theme.custom.stickerShadow,
});

// Pill-shaped action that matches GenericButton's sticker language.
const stickerPillButton = (theme) => ({
  borderRadius: '999px',
  border: theme.custom.surfaceBorder,
  boxShadow: `3px 3px 0 ${theme.custom.surfaceBorderColor}`,
  backgroundColor: theme.custom.cream,
  color: theme.palette.text.primary,
  fontWeight: 700,
  px: 2.5,
  transition: theme.transitions.create(['transform', 'box-shadow'], {
    duration: 180,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  }),
  '&:hover': {
    backgroundColor: alpha(theme.palette.warning.main, 0.25),
    border: theme.custom.surfaceBorder,
    transform: 'translate(-1px, -2px)',
    boxShadow: `5px 6px 0 ${theme.custom.surfaceBorderColor}`,
  },
  '&:active': {
    transform: 'translate(2px, 2px)',
    boxShadow: `1px 1px 0 ${theme.custom.surfaceBorderColor}`,
  },
  '@media (prefers-reduced-motion: reduce)': {
    transition: 'none',
    '&:hover': { transform: 'none' },
    '&:active': { transform: 'none' },
  },
});

const EVENT_CATEGORIES = [
  'Music',
  'Sports',
  'Education',
  'Health',
  'Technology',
  'Other',
];

export async function getServerSideProps(context) {
  const cookies = cookie.parse(context.req.headers.cookie || '');
  const token = cookies.token || null;

  if (!token) {
    return { props: { user: null } };
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return { props: { user: { id: decoded.userId } } };
  } catch {
    return { props: { user: null } };
  }
}

const formatEventDate = (value) => {
  if (!value) return 'Date not available';
  try {
    return new Date(value).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch (error) {
    return 'Date not available';
  }
};

const EventsManager = ({ user }) => {
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const refreshEvents = useCallback(async () => {
    try {
      setLoadingEvents(true);
      const response = await axios.get('/events');
      setEvents(sortUpcomingFirst(response.data));
      setFetchError('');
    } catch (error) {
      console.error('Failed to load events:', error);
      setFetchError(
        error.response?.data?.message ||
          'Unable to load events. Please try again later.'
      );
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    refreshEvents();
  }, [refreshEvents]);

  const displayedEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesCategory =
        selectedCategory === 'All' || event.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        event.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [events, selectedCategory, searchQuery]);

  return (
    <>
      <Navbar title="GATHERHUB" user={user} />
      <Box
        sx={(theme) => ({
          minHeight: '100vh',
          background: theme.custom.peachGradient,
          py: 6,
          px: { xs: 2, md: 6 },
        })}
      >
        <Box sx={{ maxWidth: '1200px', mx: 'auto' }}>
          <Typography variant="h3" textAlign="center">
            Browse events
          </Typography>
          <Typography
            variant="subtitle1"
            textAlign="center"
            sx={{ color: 'text.secondary', mt: 1 }}
          >
            See what&apos;s coming up, find your people, and RSVP.
          </Typography>
          <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
            <Button
              component={Link}
              href="/events/calendar"
              variant="outlined"
              sx={stickerPillButton}
            >
              Open calendar view
            </Button>
          </Stack>

          <Grid container spacing={4} sx={{ mt: 3 }}>
            <Grid item xs={12} md={8}>
              <Card sx={(theme) => ({ p: 2, ...stickerSurface(theme) })}>
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={2}
                  sx={{ mb: 2 }}
                >
                  <TextField
                    label="Search by name or description"
                    placeholder="Search events..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    fullWidth
                  />
                  <FormControl sx={{ minWidth: 200 }}>
                    <InputLabel id="category-filter-label">Category</InputLabel>
                    <Select
                      labelId="category-filter-label"
                      label="Category"
                      value={selectedCategory}
                      onChange={(event) =>
                        setSelectedCategory(event.target.value)
                      }
                    >
                      <MenuItem value="All">All Categories</MenuItem>
                      {EVENT_CATEGORIES.map((category) => (
                        <MenuItem key={category} value={category}>
                          {category}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Stack>
                {loadingEvents ? (
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'center',
                      py: 6,
                    }}
                  >
                    <CircularProgress />
                  </Box>
                ) : fetchError ? (
                  <Alert severity="error">{fetchError}</Alert>
                ) : displayedEvents.length === 0 ? (
                  <Alert severity="info">
                    {events.length === 0
                      ? 'No events yet. Be the first to host one.'
                      : 'No events match your filters. Try another search or category.'}
                  </Alert>
                ) : (
                  <Stack spacing={2}>
                    {displayedEvents.map((event) => {
                      const attendeeCount = Array.isArray(event.attendees)
                        ? event.attendees.length
                        : 0;
                      return (
                        <Card
                          key={event._id || event.name}
                          component={Link}
                          href={`/events/${event._id}`}
                          aria-label={`View details for ${event.name}`}
                          sx={(theme) => ({
                            display: 'block',
                            textDecoration: 'none',
                            color: 'inherit',
                            cursor: 'pointer',
                            backgroundColor: theme.custom.cream,
                            borderRadius: `${theme.shape.borderRadius}px`,
                            border: theme.custom.surfaceBorder,
                            boxShadow: theme.custom.stickerShadow,
                            transition: theme.transitions.create(
                              ['transform', 'box-shadow'],
                              {
                                duration: 180,
                                easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                              }
                            ),
                            '&:hover': {
                              transform: 'translate(-1px, -2px)',
                              boxShadow: `6px 7px 0 ${theme.custom.surfaceBorderColor}`,
                            },
                            '&:active': {
                              transform: 'translate(2px, 2px)',
                              boxShadow: `1px 1px 0 ${theme.custom.surfaceBorderColor}`,
                            },
                            '@media (prefers-reduced-motion: reduce)': {
                              transition: 'none',
                              '&:hover': { transform: 'none' },
                              '&:active': { transform: 'none' },
                            },
                          })}
                        >
                          <CardContent>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              flexWrap="wrap"
                              gap={1}
                              mb={1}
                            >
                              <Typography variant="h6">{event.name}</Typography>
                              <Chip
                                label={
                                  isUpcoming(event)
                                    ? event.category || 'Other'
                                    : 'Past event'
                                }
                                color="warning"
                                size="small"
                                sx={(theme) => ({
                                  borderRadius: '999px',
                                  border: theme.custom.surfaceBorder,
                                  boxShadow: `2px 2px 0 ${theme.custom.surfaceBorderColor}`,
                                  fontWeight: 800,
                                  letterSpacing: '0.02em',
                                  textTransform: 'uppercase',
                                })}
                              />
                            </Stack>

                            <Typography variant="body2">
                              {formatEventDate(event.date)}
                            </Typography>
                            <Typography variant="body2" sx={{ mt: 0.5 }}>
                              Location: {event.location || 'Unknown'}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ mt: 1, color: 'text.secondary' }}
                            >
                              {event.description ||
                                'No description was provided for this event.'}
                            </Typography>

                            <Divider
                              sx={(theme) => ({
                                my: 2,
                                borderColor: alpha(
                                  theme.custom.surfaceBorderColor,
                                  0.25
                                ),
                              })}
                            />

                            <Stack
                              direction={{ xs: 'column', sm: 'row' }}
                              spacing={1}
                              alignItems={{ xs: 'flex-start', sm: 'center' }}
                              justifyContent="space-between"
                            >
                              <Typography variant="body2" fontWeight={700}>
                                {attendeeCount === 0
                                  ? 'Be the first to RSVP'
                                  : `${attendeeCount} going`}
                              </Typography>
                            </Stack>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </Stack>
                )}
              </Card>
            </Grid>

            <Grid item xs={12} md={4}>
              <Card
                sx={(theme) => ({
                  p: 3,
                  ...stickerSurface(theme),
                  backgroundColor: theme.custom.peach,
                })}
              >
                <Typography variant="h6" component="h2" mb={1}>
                  Hosting something?
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ mb: 2, color: 'text.secondary' }}
                >
                  {user
                    ? 'Put your event on the board and track who is coming.'
                    : 'Log in to put your event on the board and track who is coming.'}
                </Typography>
                <Button
                  component={Link}
                  href={user ? '/events/create' : '/login'}
                  variant="contained"
                  size="large"
                  sx={(theme) => ({
                    ...stickerPillButton(theme),
                    backgroundColor: theme.palette.primary.main,
                    color: theme.palette.primary.contrastText,
                    '&:hover': {
                      ...stickerPillButton(theme)['&:hover'],
                      backgroundColor: theme.palette.primary.main,
                    },
                  })}
                >
                  {user ? 'Create an event' : 'Log in to host'}
                </Button>
              </Card>
            </Grid>
          </Grid>
        </Box>
      </Box>
      <Footer />
    </>
  );
};

EventsManager.propTypes = {
  user: PropTypes.shape({
    id: PropTypes.string,
    email: PropTypes.string,
  }),
};

export default EventsManager;
