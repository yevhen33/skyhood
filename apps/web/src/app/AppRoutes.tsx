import { useEffect, type ReactElement } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from '../components/Layout/Layout';
import HomePage from '../pages/HomePage/HomePage';
import { isAccountsEnabled, isForumEnabled } from '../lib/accounts';
import { lazyModule } from '../lib/lazyModule';
import { prefetchLikelyRoutes, routeModules } from './routeModules';

const SearchPage = lazyModule(routeModules.search);
const CityPage = lazyModule(routeModules.city);
const NewsPage = lazyModule(routeModules.news);
const AboutPage = lazyModule(routeModules.about);
const PrivacyPage = lazyModule(routeModules.privacy);
const TermsPage = lazyModule(routeModules.terms);
const AccountPage = lazyModule(routeModules.account);
const SettingsPage = lazyModule(routeModules.accountSettings);
const FriendsPage = lazyModule(routeModules.friends);
const ForumPage = lazyModule(routeModules.forum);
const ThreadPage = lazyModule(routeModules.forumThread);
const ThreadFormPage = lazyModule(routeModules.forumForm);
const UnsubscribePage = lazyModule(routeModules.unsubscribe);
const NotFoundPage = lazyModule(routeModules.notFound);

export function AppRoutes(): ReactElement {
  useEffect(prefetchLikelyRoutes, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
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
            <Route path="settings" element={<SettingsPage />} />
            {isForumEnabled() && (
              <Route path="forum">
                <Route index element={<ForumPage />} />
                <Route path="new" element={<ThreadFormPage />} />
                <Route path=":id" element={<ThreadPage />} />
                <Route path=":id/edit" element={<ThreadFormPage />} />
              </Route>
            )}
          </Route>
        )}
        {isAccountsEnabled() && <Route path="unsubscribe" element={<UnsubscribePage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
