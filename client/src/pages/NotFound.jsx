import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';

const NotFound = () => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy-950 flex items-center justify-center p-4 transition-colors">
      <Card className="max-w-md w-full text-center p-8 space-y-5 border-[#E2E8F0] dark:border-navy-800 shadow-lg">
        <div className="w-14 h-14 bg-[#EFF6FF] dark:bg-navy-800 text-[#2563EB] dark:text-[#0EA5E9] rounded-2xl flex items-center justify-center mx-auto">
          <HelpCircle className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <span className="text-3xl font-extrabold text-[#2563EB] dark:text-[#0EA5E9]">404</span>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">Page Not Found</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            The requested assessment or page could not be located.
          </p>
        </div>
        <Link to="/login" className="block w-full">
          <Button variant="primary" className="w-full">
            Back to Campus Home
          </Button>
        </Link>
      </Card>
    </div>
  );
};

export default NotFound;
