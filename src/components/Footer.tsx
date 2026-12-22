import { Link } from 'react-router-dom';
import { Server } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface FooterProps {
  onOpenApiConfig: () => void;
}

export function Footer({ onOpenApiConfig }: FooterProps) {
  const { apiMode } = useAuth();

  return (
    <footer className="border-t border-white/[0.08] bg-[#06090D] mt-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="space-y-1.5">
          <p className="font-display text-base font-semibold text-[#F4F7FA]">OptimusPrime</p>
          <p className="text-sm text-[#8598AB]">
            Smart Research Equipment Portal for engineering colleges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#93A4B4]">
          <Link to="/" className="hover:text-[#F4F7FA] transition-colors whitespace-nowrap">
            Equipment Catalog
          </Link>
          <Link to="/my-bookings" className="hover:text-[#F4F7FA] transition-colors whitespace-nowrap">
            My Bookings
          </Link>
          <Link to="/register" className="hover:text-[#F4F7FA] transition-colors whitespace-nowrap">
            Create Account
          </Link>
          <button
            type="button"
            onClick={onOpenApiConfig}
            className="inline-flex items-center gap-1.5 text-[#00BFA6] hover:text-[#26D5BE] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6] rounded"
          >
            <Server className="w-3.5 h-3.5" />
            {apiMode === 'api'
              ? 'SQLite REST API'
              : apiMode === 'spring'
                ? 'External REST API'
                : 'API Settings'}
          </button>
        </div>
      </div>
      <div className="border-t border-[#141E28]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#697C8F]">
          <p>© {new Date().getFullYear()} OptimusPrime Central Research Facility. All rights reserved.</p>
          <p>Persistent SQLite API · Django DRF &amp; Spring Boot contract ready</p>
        </div>
      </div>
    </footer>
  );
}
