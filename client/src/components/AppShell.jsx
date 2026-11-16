// Layout for every logged-in page: the navbar on top, the page below.
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

export default function AppShell() {
  return (
    <>
      <Navbar />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
