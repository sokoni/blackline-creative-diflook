import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Home from './pages/Home';
import About from './pages/About';
import Strategy from './pages/Strategy';
import Creativity from './pages/Creativity';
import Services from './pages/Services';
import CaseStudy from './pages/CaseStudy';
import Work from './pages/Work';
import Contact from './pages/Contact';

export default function App() {
  return (
    <Router>
      <Analytics />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/strategy" element={<Strategy />} />
        <Route path="/creativity" element={<Creativity />} />
        <Route path="/services" element={<Services />} />
        <Route path="/projects" element={<Work />} />
        <Route path="/work" element={<Work />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/case-study" element={<CaseStudy />} />
        <Route path="/work/:id" element={<CaseStudy />} />
        <Route path="/projects/:id" element={<CaseStudy />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Router>
  );
}
