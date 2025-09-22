import React from 'react';
import {
  AccountCircleOutlined,
  SpaceDashboardOutlined,
  HomeOutlined,
  CloudUploadOutlined,
  ChatOutlined,
  ArticleOutlined,
  StorageOutlined,
  BarChartOutlined,
  SettingsOutlined
} from '@mui/icons-material';

const iconMap = {
  home: HomeOutlined,
  upload: CloudUploadOutlined,
  chat: ChatOutlined,
  documents: ArticleOutlined,
  knowledge: StorageOutlined,
  analytics: BarChartOutlined,
  settings: SettingsOutlined,
};

const SidenavItem = ({ icon: IconCmp, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full text-left p-3 rounded-md transition-colors ${
      active ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
    }`}
  >
    <div className="flex items-center space-x-3">
      <IconCmp style={{ fontSize: 18, color: active ? '#2563eb' : '#4b5563' }} />
      <span className="text-sm font-medium">{label}</span>
    </div>
  </button>
);

const Sidenav = ({ sidenavItems, activeTab, setActiveTab }) => {
  const items = sidenavItems || [];
  const current = activeTab;
  const onSelect = setActiveTab;

  return (
    <div className="w-64 bg-white shadow-sm fixed h-full z-10 border-r border-gray-100">
      <div className="p-6 border-b border-gray-100">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 bg-blue-600 rounded-sm flex items-center justify-center">
            <SpaceDashboardOutlined sx={{ fontSize: 18, color: 'white' }} />
          </div>
          <div>
            <h1 className="text-base font-medium text-gray-900">Knowledge</h1>
            <p className="text-xs text-gray-400">Personal System</p>
          </div>
        </div>
      </div>

      <nav className="p-4 space-y-1">
        {items.map((item) => {
          const IconComponent = iconMap[item.id] || HomeOutlined;
          return (
            <SidenavItem
              key={item.id}
              icon={IconComponent}
              label={item.label}
              active={current === item.id}
              onClick={() => onSelect(item.id)}
            />
          );
        })}
      </nav>

      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-100">
        <button
          onClick={() => onSelect('profile')}
          className="w-full flex items-center space-x-3 p-3 rounded-md transition-colors hover:bg-gray-50"
        >
          <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
            <AccountCircleOutlined sx={{ fontSize: 16, color: 'white' }} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">Kimberly Tiong</p>
            <p className="text-xs text-gray-400">Admin</p>
          </div>
        </button>
      </div>
    </div>
  );
};

export default Sidenav;
