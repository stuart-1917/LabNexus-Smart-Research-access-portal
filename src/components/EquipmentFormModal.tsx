import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import { DEPARTMENTS } from '../data/seedData';
import type {
  Equipment,
  EquipmentStatus,
  UpsertEquipmentPayload,
  VisualVariant,
} from '../types/portal';

interface EquipmentFormModalProps {
  open: boolean;
  editingItem: Equipment | null;
  onClose: () => void;
  onSubmit: (payload: UpsertEquipmentPayload, editingId?: string) => Promise<void>;
}

const CATEGORIES = ['Spectroscopy', 'Imaging', 'Mechanical Testing', 'Compute', 'Signal Analysis', 'Fabrication'];

const VARIANTS: Array<{ value: VisualVariant; label: string }> = [
  { value: 'ftir', label: 'Spectrometer (FTIR)' },
  { value: 'fesem', label: 'Electron Microscope' },
  { value: 'utm', label: 'Testing Machine' },
  { value: 'gpu', label: 'Compute Cluster' },
  { value: 'oscilloscope', label: 'Oscilloscope' },
  { value: 'cnc', label: 'CNC Machining' },
  { value: 'printer3d', label: '3D Printer' },
  { value: 'xrd', label: 'X-Ray Diffractometer' },
  { value: 'afm', label: 'AFM Probe' },
  { value: 'vna', label: 'Network Analyzer' },
  { value: 'tga', label: 'Thermal Furnace' },
  { value: 'laser', label: 'Laser Optics' },
];

export function EquipmentFormModal({
  open,
  editingItem,
  onClose,
  onSubmit,
}: EquipmentFormModalProps) {
  const [name, setName] = useState('');
  const [lab, setLab] = useState('');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [modelNumber, setModelNumber] = useState('');
  const [locationCode, setLocationCode] = useState('');
  const [safetyLevel, setSafetyLevel] = useState('Standard Lab Safety');
  const [status, setStatus] = useState<EquipmentStatus>('available');
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [visualVariant, setVisualVariant] = useState<VisualVariant>('ftir');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingItem) {
      setName(editingItem.name);
      setLab(editingItem.lab);
      setDepartment(editingItem.department);
      setCategory(editingItem.category);
      setModelNumber(editingItem.modelNumber);
      setLocationCode(editingItem.locationCode);
      setSafetyLevel(editingItem.safetyLevel);
      setStatus(editingItem.status);
      setRequiresApproval(editingItem.requiresApproval);
      setVisualVariant(editingItem.visualVariant);
      setDescription(editingItem.description);
      setImageUrl(editingItem.imageUrl || '');
    } else {
      setName('');
      setLab('');
      setDepartment(DEPARTMENTS[0]);
      setCategory(CATEGORIES[0]);
      setModelNumber('');
      setLocationCode('');
      setSafetyLevel('Standard Lab Safety');
      setStatus('available');
      setRequiresApproval(false);
      setVisualVariant('ftir');
      setDescription('');
      setImageUrl('');
    }
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !lab.trim() || !modelNumber.trim() || !description.trim()) {
      setError('Fill in name, laboratory, model number, and description.');
      return;
    }

    const trimmedImg = imageUrl.trim();
    if (trimmedImg) {
      const isRelativePath = trimmedImg.startsWith('/') && !trimmedImg.startsWith('//');
      let isSafeHttpUrl = false;
      try {
        const parsed = new URL(trimmedImg);
        isSafeHttpUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        isSafeHttpUrl = false;
      }
      if (!isRelativePath && !isSafeHttpUrl) {
        setError('Image URL must be an https:// URL or a relative path starting with /.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          lab: lab.trim(),
          department,
          category,
          modelNumber: modelNumber.trim(),
          locationCode: locationCode.trim() || 'Main Research Block',
          safetyLevel: safetyLevel.trim() || 'Standard Lab Safety',
          status,
          requiresApproval,
          visualVariant,
          description: description.trim(),
          imageUrl: trimmedImg || undefined,
        },
        editingItem?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save equipment record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="equipment-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#223446] bg-[#101820] p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="equipment-modal-title" className="font-display text-xl font-semibold text-[#F4F7FA]">
                  {editingItem ? `Edit ${editingItem.name}` : 'Add Research Equipment'}
                </h2>
                <p className="text-sm text-[#93A4B4] mt-0.5">
                  Configure instrument specifications, availability, and approval policy.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close equipment form"
                className="p-2 rounded-lg text-[#93A4B4] hover:text-[#F4F7FA] hover:bg-[#192836]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="eq-name" className="block text-sm font-medium text-[#D1DCE6]">
                    Equipment name
                  </label>
                  <input
                    id="eq-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Raman Spectrometer"
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-model" className="block text-sm font-medium text-[#D1DCE6]">
                    Model number
                  </label>
                  <input
                    id="eq-model"
                    type="text"
                    value={modelNumber}
                    onChange={(e) => setModelNumber(e.target.value)}
                    placeholder="Horiba LabRAM HR"
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm font-mono text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="eq-lab" className="block text-sm font-medium text-[#D1DCE6]">
                    Laboratory
                  </label>
                  <input
                    id="eq-lab"
                    type="text"
                    value={lab}
                    onChange={(e) => setLab(e.target.value)}
                    placeholder="Photonics Lab"
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-dept" className="block text-sm font-medium text-[#D1DCE6]">
                    Department
                  </label>
                  <select
                    id="eq-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="eq-category" className="block text-sm font-medium text-[#D1DCE6]">
                    Category
                  </label>
                  <select
                    id="eq-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-status" className="block text-sm font-medium text-[#D1DCE6]">
                    Status
                  </label>
                  <select
                    id="eq-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EquipmentStatus)}
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  >
                    <option value="available">Available</option>
                    <option value="booked">Booked</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-variant" className="block text-sm font-medium text-[#D1DCE6]">
                    Schematic visual
                  </label>
                  <select
                    id="eq-variant"
                    value={visualVariant}
                    onChange={(e) => setVisualVariant(e.target.value as VisualVariant)}
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  >
                    {VARIANTS.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="eq-location" className="block text-sm font-medium text-[#D1DCE6]">
                    Location / Room
                  </label>
                  <input
                    id="eq-location"
                    type="text"
                    value={locationCode}
                    onChange={(e) => setLocationCode(e.target.value)}
                    placeholder="Block P · Room 104"
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-safety" className="block text-sm font-medium text-[#D1DCE6]">
                    Safety requirement
                  </label>
                  <input
                    id="eq-safety"
                    type="text"
                    value={safetyLevel}
                    onChange={(e) => setSafetyLevel(e.target.value)}
                    className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="eq-desc" className="block text-sm font-medium text-[#D1DCE6]">
                  Description
                </label>
                <textarea
                  id="eq-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe measurement capabilities and research use cases..."
                  className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="eq-img" className="block text-sm font-medium text-[#D1DCE6]">
                  Custom image URL (optional)
                </label>
                <input
                  id="eq-img"
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or /src/assets/images/..."
                  className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2 text-sm text-[#F4F7FA] focus:border-[#00BFA6] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(e) => setRequiresApproval(e.target.checked)}
                  className="w-4 h-4 rounded border-[#334A60] bg-[#0B1218] accent-[#00BFA6]"
                />
                <span className="text-sm text-[#D1DCE6]">
                  Require faculty approval before confirming bookings
                </span>
              </label>

              {error && <p className="text-sm text-rose-400">{error}</p>}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1C2B3A]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#93A4B4] hover:text-[#F4F7FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingItem ? 'Save Changes' : 'Add Equipment'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
