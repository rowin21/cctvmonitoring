import React, { useState } from "react";
import { Folder, Plus, Search, HelpCircle, Network, RefreshCw } from "lucide-react";

interface SidebarProps {
  branches: string[];
  activeBranch: string | null;
  onSelectBranch: (branch: string) => void;
  onAddBranch: (name: string) => void;
  onTriggerScan: () => void;
  isScanning: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  branches,
  activeBranch,
  onSelectBranch,
  onAddBranch,
  onTriggerScan,
  isScanning,
}) => {
  const [search, setSearch] = useState("");
  const [newBranchName, setNewBranchName] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBranchName.trim()) {
      onAddBranch(newBranchName.trim());
      setNewBranchName("");
      setShowAddForm(false);
    }
  };

  const filteredBranches = branches.filter((b) =>
    b.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-64 h-full bg-[#17181d] border-r border-[#2b2e36] flex flex-col text-[#e9eaee] select-none">
      {/* Search and Discovery Control Header */}
      <div className="p-3 border-b border-[#2b2e36] flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2 w-4 h-4 text-[#9ba0ac]" />
          <input
            type="text"
            placeholder="Search branches..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#121317] border border-[#2b2e36] rounded px-8 py-1.5 text-xs text-[#e9eaee] placeholder-[#9ba0ac] focus:outline-none focus:border-[#5b87f5]"
          />
        </div>

        <button
          onClick={onTriggerScan}
          disabled={isScanning}
          className="w-full flex items-center justify-center gap-2 bg-[#5b87f5] hover:bg-[#7398f7] disabled:bg-[#5b87f5]/40 text-xs font-semibold py-1.5 px-3 rounded transition-colors text-white"
        >
          {isScanning ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Scanning network...
            </>
          ) : (
            <>
              <Network className="w-3.5 h-3.5" />
              Scan local cameras
            </>
          )}
        </button>
      </div>

      {/* Hierarchical Branch List */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="flex items-center justify-between px-2 py-1.5 text-xs font-bold text-[#9ba0ac] tracking-wider uppercase">
          <span>Branches</span>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="hover:text-[#e9eaee] transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {showAddForm && (
          <form onSubmit={handleAddSubmit} className="p-2 flex flex-col gap-2">
            <input
              type="text"
              placeholder="Branch name..."
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              className="w-full bg-[#121317] border border-[#2b2e36] rounded px-2 py-1 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-2 py-1 text-[10px] text-[#9ba0ac] hover:text-[#e9eaee]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-2 py-1 text-[10px] bg-[#5b87f5] hover:bg-[#7398f7] rounded font-semibold text-white"
              >
                Add
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col gap-0.5 mt-2">
          {filteredBranches.map((branch) => (
            <button
              key={branch}
              onClick={() => onSelectBranch(branch)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left text-xs font-medium transition-colors ${
                activeBranch === branch
                  ? "bg-[#1b2436] text-[#5b87f5]"
                  : "hover:bg-[#1a1c21] text-[#9ba0ac] hover:text-[#e9eaee]"
              }`}
            >
              <Folder className="w-4 h-4 shrink-0" />
              <span className="truncate">{branch}</span>
            </button>
          ))}
          {filteredBranches.length === 0 && !showAddForm && (
            <div className="text-center py-6 text-xs text-[#9297a3] flex flex-col items-center gap-1.5">
              <HelpCircle className="w-8 h-8 opacity-30" />
              <span>No branches configured</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
