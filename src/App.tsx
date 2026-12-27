import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { AppLayout, AuthLayout } from '@/layouts/AppLayout';
import LoginPage from '@/modules/auth/LoginPage';
import RegisterPage from '@/modules/auth/RegisterPage';
import RecoverPage from '@/modules/auth/RecoverPage';
import ResetPasswordPage from '@/modules/auth/ResetPasswordPage';
import HomePage from '@/modules/feed/HomePage';
import ExplorePage from '@/modules/explore/ExplorePage';
import MessagesPage from '@/modules/messaging/MessagesPage';
import NotificationsPage from '@/modules/notifications/NotificationsPage';
import ProfilePage from '@/modules/profiles/ProfilePage';
import SettingsPage from '@/modules/settings/SettingsPage';
import BookmarksPage from '@/modules/feed/BookmarksPage';
import PostDetailPage from '@/modules/posts/PostDetailPage';
import MysicPage from '@/modules/mysic/MysicPage';
import { RealtimeBridge } from '@/components/RealtimeBridge';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RealtimeBridge />
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/recover" element={<RecoverPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>

          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/messages/:conversationId" element={<MessagesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/bookmarks" element={<BookmarksPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/profile/:handle" element={<ProfilePage />} />
            <Route path="/post/:postId" element={<PostDetailPage />} />
            <Route path="/mysic" element={<MysicPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}


