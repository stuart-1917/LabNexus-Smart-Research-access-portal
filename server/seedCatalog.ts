export interface SeedEquipmentRow {
  id: string;
  name: string;
  shortName: string;
  lab: string;
  department: string;
  category: string;
  description: string;
  status: 'available' | 'booked' | 'maintenance';
  requiresApproval: boolean;
  visualVariant: string;
  modelNumber: string;
  hourlyRateLabel: string;
  locationCode: string;
  safetyLevel: string;
  accentColor: string;
  imageUrl?: string;
  specs: Array<{ label: string; value: string }>;
}

export interface SeedBookingRow {
  id: string;
  equipmentId: string;
  equipmentName: string;
  equipmentLab: string;
  equipmentDepartment: string;
  userId: string;
  userName: string;
  userEmail: string;
  userDepartment: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled';
  requiresApproval: boolean;
  approvedById?: string;
  approvedByName?: string;
  decisionNote?: string;
  decidedAt?: string;
  createdAt: string;
}

export const SEED_EQUIPMENT_ROWS: SeedEquipmentRow[] = [
  {
    id: 'EQ-001',
    name: 'FTIR Spectrometer',
    shortName: 'FTIR-iS50',
    lab: 'Analytical Chemistry Lab',
    department: 'Materials Science',
    category: 'Spectroscopy',
    description:
      'Dual-range Fourier-transform infrared spectrometer with diamond ATR module for molecular bond identification, polymer degradation analysis, and thin-film characterization.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'ftir',
    modelNumber: 'Thermo Nicolet iS50',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block B · Room 204',
    safetyLevel: 'Class 1 Laser Enclosure',
    accentColor: '#00BFA6',
    imageUrl: '/src/assets/images/eq_ftir_spectrometer_1797910907362.jpg',
    specs: [
      { label: 'Spectral Range', value: '7800 – 350 cm⁻¹' },
      { label: 'Resolution', value: '0.09 cm⁻¹' },
      { label: 'Detector', value: 'DTGS & MCT-A' },
      { label: 'Sampling', value: 'Diamond ATR / Transmission' },
    ],
  },
  {
    id: 'EQ-002',
    name: 'Field Emission SEM (FE-SEM)',
    shortName: 'FE-SEM',
    lab: 'Electron Microscopy Suite',
    department: 'Nanotechnology',
    category: 'Imaging',
    description:
      'Ultra-high-resolution Schottky field emission scanning electron microscope equipped with EDS elemental mapping for sub-nanometer surface morphology inspection.',
    status: 'booked',
    requiresApproval: true,
    visualVariant: 'fesem',
    modelNumber: 'JEOL JSM-7900F',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block N · Cleanroom 101',
    safetyLevel: 'HV Vacuum Certified',
    accentColor: '#3B82F6',
    imageUrl: '/src/assets/images/eq_fesem_microscope_1797910905946.jpg',
    specs: [
      { label: 'Resolution', value: '0.6 nm at 15 kV' },
      { label: 'Magnification', value: '25× – 1,000,000×' },
      { label: 'Accelerating Voltage', value: '0.01 – 30 kV' },
      { label: 'Microanalysis', value: 'Oxford Ultim Max EDS' },
    ],
  },
  {
    id: 'EQ-003',
    name: 'INSTRON Universal Testing Machine',
    shortName: 'UTM-5969',
    lab: 'Structural Mechanics Lab',
    department: 'Mechanical Engineering',
    category: 'Mechanical Testing',
    description:
      'Dual-column electromechanical testing system for high-precision tensile, compression, flexural, and cyclic fatigue validation of aerospace composites and alloys.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'utm',
    modelNumber: 'INSTRON 5969 (50 kN)',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block M · Bay 03',
    safetyLevel: 'Impact Shielding Req.',
    accentColor: '#F59E0B',
    imageUrl: '/src/assets/images/eq_instron_utm_1797910908522.jpg',
    specs: [
      { label: 'Load Capacity', value: '50 kN' },
      { label: 'Crosshead Speed', value: '0.001 – 600 mm/min' },
      { label: 'Load Accuracy', value: '±0.5% of reading' },
      { label: 'Extensometer', value: 'Non-contact Video' },
    ],
  },
  {
    id: 'EQ-004',
    name: 'Multi-GPU AI Workstation',
    shortName: 'DGX-Node 04',
    lab: 'Deep Learning Cluster',
    department: 'Computer Science & AI',
    category: 'Compute',
    description:
      'Liquid-cooled compute node housing four high-bandwidth tensor accelerators for foundation model fine-tuning, physics-informed neural networks, and CUDA simulation.',
    status: 'available',
    requiresApproval: false,
    visualVariant: 'gpu',
    modelNumber: 'Supermicro 4× A100 80GB',
    hourlyRateLabel: 'Instant Booking',
    locationCode: 'Block C · Server Lab 302',
    safetyLevel: 'Remote / Local SSH',
    accentColor: '#10B981',
    imageUrl: '/src/assets/images/eq_gpu_workstation_1797910908604.jpg',
    specs: [
      { label: 'VRAM Total', value: '320 GB HBM2e' },
      { label: 'Interconnect', value: 'NVLink 600 GB/s' },
      { label: 'System Memory', value: '1 TB DDR5 ECC' },
      { label: 'NVMe Scratch', value: '15.36 TB Gen4 RAID' },
    ],
  },
  {
    id: 'EQ-005',
    name: 'Mixed-Signal Digital Oscilloscope',
    shortName: 'MSO-4154A',
    lab: 'VLSI & Embedded Systems Lab',
    department: 'Electronics & ECE',
    category: 'Signal Analysis',
    description:
      '1.5 GHz four-channel mixed-signal oscilloscope with 16 digital logic channels, integrated waveform generator, and serial protocol decoding for RF and FPGA debugging.',
    status: 'available',
    requiresApproval: false,
    visualVariant: 'oscilloscope',
    modelNumber: 'Keysight MSOX4154A',
    hourlyRateLabel: 'Instant Booking',
    locationCode: 'Block E · Room 112',
    safetyLevel: 'ESD Wrist Strap Req.',
    accentColor: '#06B6D4',
    imageUrl: '/src/assets/images/eq_oscilloscope_1797910907369.jpg',
    specs: [
      { label: 'Bandwidth', value: '1.5 GHz' },
      { label: 'Sample Rate', value: '5 GSa/s' },
      { label: 'Analog / Digital', value: '4 Analog + 16 Logic' },
      { label: 'Memory Depth', value: '4 Mpts' },
    ],
  },
  {
    id: 'EQ-006',
    name: '5-Axis CNC Machining Center',
    shortName: 'CNC-5AX',
    lab: 'Precision Manufacturing Lab',
    department: 'Mechanical Engineering',
    category: 'Fabrication',
    description:
      'High-speed simultaneous 5-axis trunnion milling center for rapid titanium, aluminum, and engineering polymer prototype machining with sub-5-micron repeatability.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'cnc',
    modelNumber: 'Haas UMC-500SS',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block M · Workshop A',
    safetyLevel: 'Supervised Machining',
    accentColor: '#64748B',
    imageUrl: '/src/assets/images/eq_cnc_machine_1797916784822.jpg',
    specs: [
      { label: 'Spindle Speed', value: '15,000 RPM' },
      { label: 'Travel (X/Y/Z)', value: '610 × 406 × 406 mm' },
      { label: 'Repeatability', value: '±0.004 mm' },
      { label: 'Tool Changer', value: '30+1 Side-Mount' },
    ],
  },
  {
    id: 'EQ-007',
    name: 'Industrial Dual-Extrusion 3D Printer',
    shortName: 'FDM-PRO',
    lab: 'Additive Manufacturing Studio',
    department: 'Mechanical Engineering',
    category: 'Fabrication',
    description:
      'Heated-chamber composite additive printer supporting carbon-fiber reinforced nylon, PEEK, and soluble PVA supports for functional robotics enclosures and jigs.',
    status: 'available',
    requiresApproval: false,
    visualVariant: 'printer3d',
    modelNumber: 'Ultimaker S7 Pro Bundle',
    hourlyRateLabel: 'Instant Booking',
    locationCode: 'Block M · Studio 208',
    safetyLevel: 'HEPA Filtered Enclosure',
    accentColor: '#14B8A6',
    imageUrl: '/src/assets/images/eq_3d_printer_1797916784810.jpg',
    specs: [
      { label: 'Build Volume', value: '330 × 240 × 300 mm' },
      { label: 'Layer Resolution', value: '20 – 600 μm' },
      { label: 'Nozzle Max Temp', value: '280 °C Dual' },
      { label: 'Materials', value: 'PA-CF, PETG, PLA, TPU' },
    ],
  },
  {
    id: 'EQ-008',
    name: 'X-Ray Diffractometer (XRD)',
    shortName: 'XRD-D8',
    lab: 'Crystallography & Phase Lab',
    department: 'Materials Science',
    category: 'Spectroscopy',
    description:
      'Automated powder X-ray diffractometer featuring a Cu-Kα sealed tube and LynxEye linear detector for phase identification, crystallite size, and residual stress studies.',
    status: 'maintenance',
    requiresApproval: true,
    visualVariant: 'xrd',
    modelNumber: 'Bruker D8 Advance',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block B · Room 108',
    safetyLevel: 'Radiation Interlocked',
    accentColor: '#6366F1',
    imageUrl: '/src/assets/images/eq_xrd_diffractometer_1797916785323.jpg',
    specs: [
      { label: 'Radiation Source', value: 'Cu-Kα (λ = 1.5406 Å)' },
      { label: 'Angular Range', value: '5° – 120° 2θ' },
      { label: 'Step Size', value: '0.0001° min' },
      { label: 'Status Note', value: 'Tube realignment in progress' },
    ],
  },
  {
    id: 'EQ-009',
    name: 'Atomic Force Microscope (AFM)',
    shortName: 'AFM-NX10',
    lab: 'Surface Metrology Lab',
    department: 'Nanotechnology',
    category: 'Imaging',
    description:
      'True non-contact mode scanning probe microscope engineered for accurate 3D topography, phase imaging, and nanomechanical force spectroscopy without tip wear.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'afm',
    modelNumber: 'Park Systems NX10',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block N · Vibration Lab',
    safetyLevel: 'Acoustic Isolation Req.',
    accentColor: '#34D399',
    imageUrl: '/src/assets/images/eq_afm_microscope_1797916785400.jpg',
    specs: [
      { label: 'XY Scan Range', value: '50 × 50 μm' },
      { label: 'Z Noise Floor', value: '< 0.03 nm' },
      { label: 'Modes', value: 'Non-contact, PinPoint, KPFM' },
      { label: 'Sample Stage', value: '150 mm motorized' },
    ],
  },
  {
    id: 'EQ-010',
    name: 'Vector Network Analyzer (VNA)',
    shortName: 'VNA-43G',
    lab: 'Microwave & Antenna Lab',
    department: 'Electronics & ECE',
    category: 'Signal Analysis',
    description:
      'Precision 4-port vector network analyzer covering S-parameters up to 43.5 GHz for 5G/6G phased-array antenna tuning, metamaterial characterization, and filter design.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'vna',
    modelNumber: 'Rohde & Schwarz ZNA43',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block E · RF Room 304',
    safetyLevel: 'Torque Wrench Cal.',
    accentColor: '#EAB308',
    imageUrl: '/src/assets/images/eq_vna_analyzer_1797916786764.jpg',
    specs: [
      { label: 'Frequency Range', value: '10 MHz – 43.5 GHz' },
      { label: 'Dynamic Range', value: '146 dB typical' },
      { label: 'Ports', value: '4-Port 2.92 mm' },
      { label: 'Output Power', value: 'Up to +15 dBm' },
    ],
  },
  {
    id: 'EQ-011',
    name: 'TGA/DSC Thermal Analyzer',
    shortName: 'STA-449',
    lab: 'Thermal Characterization Lab',
    department: 'Materials Science',
    category: 'Spectroscopy',
    description:
      'Simultaneous thermogravimetric and differential scanning calorimeter for measuring decomposition kinetics, glass transitions, and enthalpy shifts up to 1550 °C.',
    status: 'booked',
    requiresApproval: true,
    visualVariant: 'tga',
    modelNumber: 'Netzsch STA 449 F3',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'Block B · Room 212',
    safetyLevel: 'High Temp Furnace',
    accentColor: '#F97316',
    imageUrl: '/src/assets/images/eq_tga_analyzer_1797916786969.jpg',
    specs: [
      { label: 'Temp Range', value: 'RT – 1550 °C' },
      { label: 'Heating Rate', value: '0.001 – 50 K/min' },
      { label: 'Balance Resolution', value: '0.1 μg' },
      { label: 'Atmosphere', value: 'N₂ / Ar / Dry Air' },
    ],
  },
  {
    id: 'EQ-012',
    name: 'Optical Laser Micromachining Rig',
    shortName: 'LMR-CO2',
    lab: 'Photonics & Optomechanics Lab',
    department: 'Physics & Optics',
    category: 'Fabrication',
    description:
      'Precision galvanometer-steered optical table rig for microfluidic channel scribing, thin-film ablation, and rapid acrylic/quartz optical jig fabrication.',
    status: 'available',
    requiresApproval: false,
    visualVariant: 'laser',
    modelNumber: 'Coherent Diamond C-70',
    hourlyRateLabel: 'Instant Booking',
    locationCode: 'Block P · Optics Bay 02',
    safetyLevel: 'Class 4 Interlocked',
    accentColor: '#0EA5E9',
    specs: [
      { label: 'Wavelength', value: '10.6 μm / 532 nm' },
      { label: 'Spot Diameter', value: '18 μm focused' },
      { label: 'Work Area', value: '450 × 300 mm' },
      { label: 'Positioning', value: '±2 μm galvo scan' },
    ],
  },
];

function createFutureIso(daysAhead: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSeedBookings(): SeedBookingRow[] {
  return [
    {
      id: 'BK-2401',
      equipmentId: 'EQ-002',
      equipmentName: 'Field Emission SEM (FE-SEM)',
      equipmentLab: 'Electron Microscopy Suite',
      equipmentDepartment: 'Nanotechnology',
      userId: 'seed-student-1',
      userName: 'Arjun Rao',
      userEmail: 'arjun.rao@skcet.ac.in',
      userDepartment: 'Materials Science',
      startTime: createFutureIso(1, 10, 0),
      endTime: createFutureIso(1, 12, 30),
      purpose: 'Surface morphology imaging of electrospun TiO2 nanofiber mats',
      status: 'confirmed',
      requiresApproval: true,
      approvedById: 'seed-faculty-1',
      approvedByName: 'Dr. Kavitha Raman',
      decisionNote: 'Sample prep verified with cleanroom checklist.',
      decidedAt: createFutureIso(-1, 15, 0),
      createdAt: createFutureIso(-2, 14, 15),
    },
    {
      id: 'BK-2402',
      equipmentId: 'EQ-001',
      equipmentName: 'FTIR Spectrometer',
      equipmentLab: 'Analytical Chemistry Lab',
      equipmentDepartment: 'Materials Science',
      userId: 'seed-student-2',
      userName: 'Meera Nair',
      userEmail: 'meera.nair@skcet.ac.in',
      userDepartment: 'Computer Science & AI',
      startTime: createFutureIso(2, 14, 0),
      endTime: createFutureIso(2, 16, 0),
      purpose: 'Spectral baseline collection for dielectric nanocomposite sensor paper',
      status: 'pending',
      requiresApproval: true,
      createdAt: createFutureIso(-1, 9, 45),
    },
    {
      id: 'BK-2403',
      equipmentId: 'EQ-006',
      equipmentName: '5-Axis CNC Machining Center',
      equipmentLab: 'Precision Manufacturing Lab',
      equipmentDepartment: 'Mechanical Engineering',
      userId: 'seed-student-1',
      userName: 'Arjun Rao',
      userEmail: 'arjun.rao@skcet.ac.in',
      userDepartment: 'Materials Science',
      startTime: createFutureIso(3, 9, 30),
      endTime: createFutureIso(3, 12, 0),
      purpose: 'Machining 6061 aluminum optical breadboard mounting fixtures',
      status: 'pending',
      requiresApproval: true,
      createdAt: createFutureIso(-1, 16, 20),
    },
    {
      id: 'BK-2404',
      equipmentId: 'EQ-004',
      equipmentName: 'Multi-GPU AI Workstation',
      equipmentLab: 'Deep Learning Cluster',
      equipmentDepartment: 'Computer Science & AI',
      userId: 'seed-student-2',
      userName: 'Meera Nair',
      userEmail: 'meera.nair@skcet.ac.in',
      userDepartment: 'Computer Science & AI',
      startTime: createFutureIso(1, 13, 0),
      endTime: createFutureIso(1, 17, 0),
      purpose: 'Distributed fine-tuning of defect-detection vision model on SEM corpus',
      status: 'confirmed',
      requiresApproval: false,
      createdAt: createFutureIso(-1, 11, 0),
    },
    {
      id: 'BK-2405',
      equipmentId: 'EQ-005',
      equipmentName: 'Mixed-Signal Digital Oscilloscope',
      equipmentLab: 'VLSI & Embedded Systems Lab',
      equipmentDepartment: 'Electronics & ECE',
      userId: 'seed-student-1',
      userName: 'Arjun Rao',
      userEmail: 'arjun.rao@skcet.ac.in',
      userDepartment: 'Materials Science',
      startTime: createFutureIso(2, 10, 0),
      endTime: createFutureIso(2, 12, 0),
      purpose: 'Capturing SPI timing jitter on custom sensor readout PCB revision 2',
      status: 'confirmed',
      requiresApproval: false,
      createdAt: createFutureIso(0, 8, 10),
    },
    {
      id: 'BK-2406',
      equipmentId: 'EQ-003',
      equipmentName: 'INSTRON Universal Testing Machine',
      equipmentLab: 'Structural Mechanics Lab',
      equipmentDepartment: 'Mechanical Engineering',
      userId: 'seed-student-2',
      userName: 'Meera Nair',
      userEmail: 'meera.nair@skcet.ac.in',
      userDepartment: 'Computer Science & AI',
      startTime: createFutureIso(4, 15, 0),
      endTime: createFutureIso(4, 16, 30),
      purpose: 'Tensile yield benchmark on printed carbon-fiber drone arm coupons',
      status: 'pending',
      requiresApproval: true,
      createdAt: createFutureIso(0, 10, 5),
    },
  ];
}
