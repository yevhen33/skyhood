import { lazy, useEffect, type ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Layout } from '../components/Layout/Layout';
import HomePage from '../pages/HomePage/HomePage';
import { SHARED_HOME_LANGUAGES, sharedHomePath } from '../config/sharedLinks';
import { isAccountsEnabled } from '../lib/accounts';
import { prefetchLikelyRoutes, routeModules } from './routeModules';

const SearchPage = lazy(routeModules.search);
const CityPage = lazy(routeModules.city);
const NewsPage = lazy(routeModules.news);
const AboutPage = lazy(routeModules.about);
const PrivacyPage = lazy(routeModules.privacy);
const TermsPage = lazy(routeModules.terms);
const AccountPage = lazy(routeModules.account);
const FriendsPage = lazy(routeModules.friends);
const NotFoundPage = lazy(routeModules.notFound);

export function AppRoutes(): ReactElement {
  useEffect(prefetchLikelyRoutes, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        {/* The address only chooses the preview in messengers: the reader keeps their language. */}
        {SHARED_HOME_LANGUAGES.map(language => (
          <Route
            key={language}
            path={sharedHomePath(language)}
            element={<Navigate to="/" replace />}
          />
        ))}
        <Route path="search" element={<SearchPage />} />
        <Route path="search/:id" element={<CityPage />} />
        <Route path="news" element={<NewsPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        {isAccountsEnabled() && (
          <Route path="account">
            <Route index element={<AccountPage />} />
            <Route path="friends" element={<FriendsPage />} />
          </Route>
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
