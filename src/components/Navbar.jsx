import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './Navbar.css';

export default function Navbar({ variant }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Determine current active variant (white or black)
  let activeVariant = variant;
  if (!activeVariant) {
    const path = location.pathname;
    if (path === '/' || path === '/about' || path === '/services') {
      activeVariant = 'white';
    } else {
      activeVariant = 'black';
    }
  }

  const isWhite = activeVariant === 'white';
  const logoSrc = isWhite
    ? '/images/Main Logo Full (B_Rainbow).png'
    : '/images/Main Logo Full (white).png';

  const isActive = (path) => location.pathname === path;

  return (
    <header className={`blc-navbar variant-${activeVariant}`}>
      <div className="blc-navbar-container">
        {/* Logo */}
        <Link to="/" className="blc-logo">
          <img src={logoSrc} alt="BlackLine Creative" />
        </Link>

        {/* Desktop Navigation */}
        <nav className="blc-nav">
          {/* BLACKLINE THEORY Dropdown */}
          <div className="blc-nav-dropdown">
            <Link to="/" className={`blc-nav-link blc-dropdown-trigger ${isActive('/') || isActive('/strategy') || isActive('/creativity') ? 'active' : ''}`}>
              BLACKLINE THEORY
            </Link>
            <div className="blc-dropdown-menu">
              <Link to="/strategy">STRATEGY</Link>
              <Link to="/creativity">CREATIVITY</Link>
            </div>
          </div>

          <Link to="/services" className={`blc-nav-link ${isActive('/services') ? 'active' : ''}`}>SERVICES</Link>

          {/* PROJECTS Dropdown (hidden while unfinished)
          <div className="blc-nav-dropdown">
            <Link to="/projects" className={`blc-nav-link blc-dropdown-trigger ${isActive('/projects') || isActive('/work') ? 'active' : ''}`}>
              PROJECTS
            </Link>
            <div className="blc-dropdown-menu">
              <Link to="/projects">ALL PROJECTS</Link>
              <Link to="/case-study">CASE STUDY</Link>
            </div>
          </div>
          */}

          <Link to="/about" className={`blc-nav-link ${isActive('/about') ? 'active' : ''}`}>ABOUT US</Link>
          <Link to="/contact" className={`blc-nav-link ${isActive('/contact') ? 'active' : ''}`}>CONTACT</Link>

          {/* LET'S TALK Button */}
          <Link to="/contact" className="blc-talk-button">
            LET'S TALK
          </Link>
        </nav>

        {/* Mobile Hamburger Button */}
        <button
          className="blc-hamburger"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? (
            <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="blc-mobile-drawer">
          <div className="blc-mobile-links">
            <Link to="/" className="blc-mobile-link">BLACKLINE THEORY</Link>
            <Link to="/strategy" className="blc-mobile-link" style={{ paddingLeft: '20px', fontSize: '18px', opacity: 0.8 }}>└ STRATEGY</Link>
            <Link to="/creativity" className="blc-mobile-link" style={{ paddingLeft: '20px', fontSize: '18px', opacity: 0.8 }}>└ CREATIVITY</Link>
            <Link to="/services" className="blc-mobile-link">SERVICES</Link>
            {/* Hidden while unfinished
            <Link to="/projects" className="blc-mobile-link">PROJECTS</Link>
            <Link to="/case-study" className="blc-mobile-link" style={{ paddingLeft: '20px', fontSize: '18px', opacity: 0.8 }}>└ CASE STUDY</Link>
            */}
            <Link to="/about" className="blc-mobile-link">ABOUT US</Link>
            <Link to="/contact" className="blc-mobile-link">CONTACT</Link>
          </div>

          <div style={{ marginTop: '40px' }}>
            <Link to="/contact" className="blc-talk-button" style={{ display: 'block', textAlign: 'center', width: '100%' }}>
              LET'S TALK
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
