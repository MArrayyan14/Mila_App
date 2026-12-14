// All the pages and which ones need a login.
import { Link, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppShell from './components/AppShell.jsx';
import Signup from './pages/Signup.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import Login from './pages/Login.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Browse from './pages/Browse.jsx';
import Notifications from './pages/Notifications.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminListings from './pages/AdminListings.jsx';
import AdminFlagged from './pages/AdminFlagged.jsx';
import AdminReference from './pages/AdminReference.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import Profile from './pages/Profile.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import NewListing from './pages/NewListing.jsx';
import EditListing from './pages/EditListing.jsx';
import ListingDetail from './pages/ListingDetail.jsx';
import MyListings from './pages/MyListings.jsx';

function NotFound() {
  return (
    <main className="center-page">
      <h1>Page not found</h1>
      <p className="muted">That address does not exist on Mila?.</p>
      <Link className="btn btn-primary" to="/">Go to the home page</Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Pages that need a login */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Browse />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/my-listings" element={<MyListings />} />
          <Route
            path="/my-claims"
            element={<ComingSoon title="My Claims" text="Claims you submit will appear here once claims are built in Sprint 4." />}
          />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="listings" element={<AdminListings />} />
            <Route path="flagged" element={<AdminFlagged />} />
            <Route path="categories" element={<AdminReference kind="categories" />} />
            <Route path="locations" element={<AdminReference kind="locations" />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
          <Route path="/listings/new" element={<NewListing />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/listings/:id/edit" element={<EditListing />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
