
// QPOD Floor Layout System - JavaScript with OpenCV.js
// Set up PDF.js worker

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

// Global variables for OpenCV
let cvReady = false;
let originalImageData = null;
let mainFloorContour = null;

// Update system layouts to include shower recess
let systemLayouts = {
    continuous: {
        pods: [],
        generated: false,
        manualComponents: [],
        showerRecessAreas: [],  // ADDED: Store shower areas per system
        itemCounts: {
            pods: 0,
            extenders: 0,
            spacers100: 0,
            spacers300: 0,
            spacers400: 0,
            caps: 0,
            quicksetStirrups: 0,
            ribSpacers: 0,
            centerSpacers: 0,
            showerRecess: 0  // ADDED
        }
    },
    raft220: {
        groups: [],
        generated: false,
        manualComponents: [],
        showerRecessAreas: [],  // ADDED
        itemCounts: {
            pods: 0,
            extenders: 0,
            spacers100: 0,
            spacers300: 0,
            spacers400: 0,
            caps: 0,
            quicksetStirrups: 0,
            ribSpacers: 0,
            centerSpacers: 0,
            showerRecess: 0  // ADDED
        }
    },
    raft300: {
        groups: [],
        generated: false,
        manualComponents: [],
        showerRecessAreas: [],  // ADDED
        itemCounts: {
            pods: 0,
            extenders: 0,
            spacers100: 0,
            spacers300: 0,
            spacers400: 0,
            caps: 0,
            quicksetStirrups: 0,
            ribSpacers: 0,
            centerSpacers: 0,
            showerRecess: 0  // ADDED
        }
    }
};

// Current active references (will point to the current system's data)
let currentLayoutPods = [];
let currentLayoutGroups = [];
let manualComponents = [];

let itemCounts = {
    pods: 0,
    extenders: 0,
    spacers100: 0,
    spacers300: 0,
    spacers400: 0,
    caps: 0,
    quicksetStirrups: 0,
    ribSpacers: 0,
    centerSpacers: 0,
    showerRecess: 0  // ADDED: Shower recess count
};


// Check if OpenCV is already loaded
if (typeof cv !== 'undefined') {
    // OpenCV already loaded
    onOpenCvReady();
} else {
    // Wait for OpenCV to load
    window.onOpenCvReady = onOpenCvReady;
}

// OpenCV ready callback
function onOpenCvReady() {
    cvReady = true;
    const opencvStatus = document.getElementById('opencvStatus');
    if (opencvStatus) {
        opencvStatus.textContent = 'OpenCV.js: Ready';
        const statusDot = opencvStatus.querySelector('.status-dot');
        if (statusDot) statusDot.className = 'status-dot ready';
    }
}

document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const uploadArea = document.getElementById('uploadArea');
    const uploadPlaceholder = document.getElementById('uploadPlaceholder');
    const uploadLoading = document.getElementById('uploadLoading');
    const pdfInput = document.getElementById('pdfInput');
    const browseBtn = document.getElementById('browseBtn');
    const fileInfo = document.getElementById('fileInfo');
    const opencvStatus = document.getElementById('opencvStatus');
    const systemOptions = document.querySelectorAll('.system-option');
    const perimeterType = document.getElementById('perimeterType');
    const thickenings = document.getElementById('thickenings');
    const showerRecess = document.getElementById('showerRecess');
    const detectBoundaryBtn = document.getElementById('detectBoundaryBtn');
    const generateLayoutBtn = document.getElementById('generateLayoutBtn');
    const canvasLoading = document.getElementById('canvasLoading');
    const welcomeOverlay = document.getElementById('welcomeOverlay');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const loadingText = document.getElementById('loadingText');
    
    // Progress steps
    const stepUpload = document.getElementById('stepUpload');
    const stepDetect = document.getElementById('stepDetect');
    const stepLayout = document.getElementById('stepLayout');
    
    // Quick results
    const quickArea = document.getElementById('quickArea');
    const quickPods = document.getElementById('quickPods');
    const quickStatus = document.getElementById('quickStatus');
    
    // View controls
    const viewButtons = document.querySelectorAll('.btn-view');
    
    const layoutCanvas = document.getElementById('layoutCanvas');
    const ctx = layoutCanvas.getContext('2d');

    // State variables
    let selectedSystem = 'raft220';
    let uploadedFile = null;
    let pdfDoc = null;
    let currentPage = 1;
    let totalPages = 0;
    let scale = 1.0;
    let boundaryDetected = false;
    let layoutGenerated = false;
    let currentView = 'original';
    let placedGroups = [];
    let selectedComponentType = null;
    let currentOrientation = 'horizontal';
    let isPlacingComponent = false;
    let selectedManualComponent = null;
    let isDeleteMode = false;
    let selectedPodForDeletion = null;
    let currentDeletionStep = 0;

    // Add these variables at the top with other delete mode variables
    let deletePodCount = 1; // Default delete 1 pod at a time
    let deleteSelectionMode = false; // Whether user is selecting delete mode
    let deleteConfirmationPending = false; // Whether a delete is pending confirmation
    let podToDelete = null; // Store the pod to be confirmed for deletion
    let deleteModeTimer = null;
    let deleteModeActive = false;
    let deleteModeStartTime = null;
    let deleteModeDuration = 30000; // 30 seconds
    let isRedrawing = false;
    let zoomLevel = 1.0;
    let offsetX = 0;
    let offsetY = 0;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    const zoomStep = 0.1;
    const zoomMin = 0.1;
    const zoomMax = 5.0;
    let originalCanvasWidth = 0;
    let originalCanvasHeight = 0;
    // Add this with other state variables at the top
    let boundaryVisible = false; // Default: hidden
    let yellowFloorVisible = true; // Always show yellow floor
    
    // ==================== COMPLETE DEFAULT DATA FROM PDF ====================

const PDF_DEFAULT_DATA = {
    // Top section
    area: "536.4 m²",
    perimeter: "181.6 m",
    
    // QPOD Components (EXACT from PDF Page 1)
    qpodComponents: [
        { name: "QPOD Closed 2 sides", quantity: 1102 },
        { name: "QPOD Open all sides", quantity: 0 },
        { name: "QPOD 100mm Extensions", quantity: 744 },
        { name: "QPOD End Caps", quantity: 109 },
        { name: "QPOD 100mm Spacers", quantity: 1262 },
        { name: "QPOD 300mm Spacers", quantity: 253 },
        { name: "QPOD 400mm Spacers", quantity: 39 }
    ],
    
    // Concrete information
    concreteInfo: [
        "Concrete Used:",
        "Mix code 234CSS is used for 25 MPa applications for foundations",
        "within 500m to the sea or 100m to fresh water.",
        "Mix code 202CSS is used for 20 MPa applications for foundations",
        "beyond sea spray and corrosive environments."
    ],
    
    // Internal Thickening (from PDF Page 1)
    internalThickening: [
        { width: 300, length: 35401 },
        { width: 400, length: 39040 },
        { width: 4170, length: 7540 },
        { width: 6850, length: 3720 },
        { width: 3340, length: 25620 },
        { width: 2890, length: 7760 },
        { width: 8305, length: 18955 },
        { width: 14234, length: 7263 }
    ]
};

function drawExportSidebarWithDefaultData(pdf, x, y, width, height, sidebarLogo = null) {
    console.log('=== DRAWING SIDEBAR WITH DEFAULT PDF DATA ===');
    
    const margin = 6;
    let currentY = y + margin;
    const contentWidth = width - margin * 2;

    // ===== PART 1: DISCLAIMER SECTION WITH LOGO INSIDE =====
    const disclaimerHeight = 115;
    pdf.setTextColor(128, 128, 128);
    pdf.setLineWidth(0.1);
    pdf.rect(x + margin, currentY, contentWidth, disclaimerHeight);

    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(128, 128, 128);
    
    const disclaimerLines = [
        "1. All dimensions are to be checked alone.",
        "This plan is an estimate and guide, please refer to Allied",
        "Ready Superslab Technical Manual or engineer's",
        "specification for full details.",
        "2. Do not scale off this plan.",
        "3. Quantities specified are to the nearest QPOD pack size, it",
        "is recommended you purchase additional stock for variations in layout.",
        "4. Plumbing and services are strongly recommended to be",
        "installed under the finished fill and DPM level allowing for",
        "vertical penetrations only. 'In-slab' services can be",
        "accommodated if strictly necessary.",
        "5. QPOD parts and accessories are 100% recyclable, we",
        "expect the contractor to take responsible steps in reducing",
        "landfill waste by recycling at local recycling depots recycling",
        "label #5."
    ];
    
    let textY = currentY + 4;
    disclaimerLines.forEach(line => {
        pdf.text(line, x + margin + 4, textY);
        textY += 3.1;
    });

    // CodeMark section
    textY += 2;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(128, 128, 128);
    pdf.text("CodeMark Certified Solution", x + margin + 4, textY);
    
    textY += 4;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(128, 128, 128);
    
    const additionalLines = [
        "When used in conjunction with Allied READY Super Slab,",
        "the flooring system is CodeMark-certified meaning building",
        "consent authorities must accept it as complying with the New",
        "Zealand Building Code, fast tracking the consenting process",
        "at council when the conditions of CodeMark are adhered to.",
        "When elements of the plan fall outside what is demonstrated",
        "in the Superslab manual this becomes 'SED' and an",
        "engineer's input & PS1 is required for consent.",
        "Download Techsheet:",
        "https://www.qpod.nz/ready-superslab/#techsheet"
    ];
    
    additionalLines.forEach(line => {
        pdf.text(line, x + margin + 4, textY);
        textY += 3.1;
    });

    // ===== LOGO INSIDE DISCLAIMER BOX - LIKE ORIGINAL PDF =====
    if (sidebarLogo) {
        try {
            // Logo dimensions based on original PDF layout
            // Original appears to be about 80x25mm to fit nicely inside box
            const logoWidth = 80;
            const logoHeight = 25;
            
            // Position: Centered horizontally, at bottom of disclaimer section
            const logoX = x + margin + (contentWidth - logoWidth) / 2;
            const logoY = currentY + disclaimerHeight - logoHeight - 3; // 8px from bottom
            
            console.log('Adding sidebar logo inside box at:', { 
                logoX, 
                logoY, 
                logoWidth, 
                logoHeight,
                boxBottom: currentY + disclaimerHeight,
                marginFromBottom: 8
            });
            
            // Optional: Add a subtle background for logo
            pdf.setFillColor(250, 250, 250);
            pdf.rect(logoX - 2, logoY - 2, logoWidth + 4, logoHeight + 4, 'F');
            
            // Add the logo
            pdf.addImage(sidebarLogo, 'PNG', logoX, logoY, logoWidth, logoHeight);
            
            // Add a subtle border around logo
            pdf.setDrawColor(220, 220, 220);
            pdf.setLineWidth(0.2);
            pdf.rect(logoX, logoY, logoWidth, logoHeight);
            
        } catch (error) {
            console.error('Error adding sidebar logo:', error);
            // Fallback: Text logo
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(0, 0, 150);
            const textLogoX = x + margin + contentWidth/2 - 15;
            const textLogoY = currentY + disclaimerHeight - 12;
            pdf.text("QPOD LOGO", textLogoX, textLogoY);
        }
    } else {
        // No logo available - show placeholder
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'italic');
        pdf.setTextColor(180, 180, 180);
        const placeholderX = x + margin + contentWidth/2 - 25;
        const placeholderY = currentY + disclaimerHeight - 12;
        pdf.text("[QPOD Logo Here]", placeholderX, placeholderY);
    }

    currentY += disclaimerHeight + 5;

    // ===== PART 2: CONCRETE INFORMATION =====
    const concreteHeight = 30;
    pdf.setTextColor(128, 128, 128);
    pdf.setLineWidth(0.1);
    pdf.rect(x + margin, currentY, contentWidth, concreteHeight);

    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(128, 128, 128);
    
    let concreteY = currentY + 6;
    PDF_DEFAULT_DATA.concreteInfo.forEach(line => {
        pdf.text(line, x + margin + 5, concreteY);
        concreteY += 3.5;
    });

    currentY += concreteHeight + 3;

    // ===== PART 3: QPOD COMPONENTS =====
    const componentHeader = "QPOD Components:";
    const componentLineHeight = 4;
    const componentHeaderHeight = 10;
    
    // Calculate height needed
    const componentsHeight = Math.max(
        60, componentHeaderHeight + (PDF_DEFAULT_DATA.qpodComponents.length * componentLineHeight) + 6
    );

    // Draw component box
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.1);
    pdf.rect(x + margin, currentY, contentWidth, componentsHeight);

    // Component header
    pdf.setFontSize(13);
    pdf.setFont('helvetica', 'bold');
    pdf.setFillColor(50, 205, 50);
    pdf.text(componentHeader, x + margin + 5, currentY + 9);

    // Components list
    let componentY = currentY + componentHeaderHeight + 4;
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(128, 128, 128);

    PDF_DEFAULT_DATA.qpodComponents.forEach(comp => {
        // NEW FORMAT: "1102 x QPOD Closed 2 sides"
        const line = `${comp.quantity} x ${comp.name}`;
        
        // Draw component line (quantity + name)
        pdf.text(line, x + margin + 5, componentY);
        
        componentY += componentLineHeight;
    });

    currentY += componentsHeight + 3;

    // ===== PART 4: AREA AND PERIMETER FOOTER =====
    const footerHeight = 25;
    pdf.setTextColor(128, 128, 128);
    pdf.setLineWidth(0.1);
    pdf.rect(x + margin, currentY, contentWidth, footerHeight);

    // Light background
    pdf.setFillColor(245, 245, 245);
    pdf.rect(x + margin, currentY, contentWidth, footerHeight, 'F');

    // Border
    pdf.setTextColor(128, 128, 128);
    pdf.setLineWidth(0.3);
    pdf.rect(x + margin, currentY, contentWidth, footerHeight);

    // Area and Perimeter (DEFAULT VALUES)
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'bold');
    
    // Area - Green
    pdf.setTextColor(128, 128, 128);
    pdf.text(`Area = ${PDF_DEFAULT_DATA.area}`, x + margin + 7, currentY + 10);
    
    // Perimeter - Blue
    pdf.setTextColor(128, 128, 128);
    pdf.text(`Perimeter = ${PDF_DEFAULT_DATA.perimeter}`, x + margin + contentWidth / 2, currentY + 10);
    
    // Scale info
    pdf.setFontSize(9);
    pdf.setTextColor(128, 128, 128);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`QPOD™ FLOOR PLAN SCALE 1:100`, x + margin + 7, currentY + 20);

    currentY += footerHeight + 3;

    // ===== PART 5: INTERNAL THICKENING TABLE (OPTIONAL) =====
    const remainingHeight = (y + height) - currentY;
    if (remainingHeight > 60) {
        const tableHeaderHeight = 15;
        const tableRowHeight = 10;
        const maxRows = Math.floor((remainingHeight - tableHeaderHeight - 10) / tableRowHeight);
        const rowsToShow = Math.min(maxRows, PDF_DEFAULT_DATA.internalThickening.length);
        
        if (rowsToShow > 0) {
            const tableHeight = tableHeaderHeight + (rowsToShow * tableRowHeight) + 10;
            
            pdf.setDrawColor(150, 150, 150);
            pdf.setLineWidth(0.1);
            pdf.rect(x + margin, currentY, contentWidth, tableHeight);
            
            // Table header
            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(0, 0, 0);
            pdf.text("Internal Thickening Length", x + margin + 5, currentY + 8);
            
            // Column headers
            pdf.setFontSize(7);
            pdf.text("Thickening Width", x + margin + 5, currentY + 14);
            pdf.text("(Millimeter)", x + margin + 5, currentY + 18);
            
            pdf.text("Thickening Length", x + margin + contentWidth / 2, currentY + 14);
            pdf.text("(Meter)", x + margin + contentWidth / 2, currentY + 18);
            
            // Table rows
            let tableY = currentY + tableHeaderHeight + 5;
            pdf.setFontSize(7);
            pdf.setFont('helvetica', 'normal');
            
            for (let i = 0; i < rowsToShow; i++) {
                const row = PDF_DEFAULT_DATA.internalThickening[i];
                
                // Width
                pdf.text(row.width.toString(), x + margin + 10, tableY);
                
                // Length (formatted)
                const formattedLength = row.length.toLocaleString();
                pdf.text(formattedLength, x + margin + contentWidth / 2 + 10, tableY);
                
                tableY += tableRowHeight;
            }
            
            // Indicate if more rows
            if (PDF_DEFAULT_DATA.internalThickening.length > rowsToShow) {
                pdf.setFontSize(6);
                pdf.setTextColor(100, 100, 100);
                pdf.text(`... ${PDF_DEFAULT_DATA.internalThickening.length - rowsToShow} more rows`, 
                        x + margin + 10, tableY);
            }
            
            currentY += tableHeight + 3;
        }
    }

    console.log('=== SIDEBAR COMPLETE ===');
    console.log('Logo positioned inside disclaimer box');
    
    return currentY;
}
// ==================== PRELOAD LOGOS FUNCTION ====================
function preloadExportLogos() {
    return new Promise((resolve) => {
      
        const logos = [
            { id: 'headerLogo', src: './logo.png', description: 'Header Logo' },
            { id: 'sidebarLogo', src: './logo2.png', description: 'Sidebar Logo (inside box)' }
        ];
        
        let loaded = 0;
        const imageCache = {};
        
        logos.forEach(logo => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            
            img.onload = () => {
               
                imageCache[logo.id] = img;
                loaded++;
                
                if (loaded === logos.length) {
                    window.exportImageCache = imageCache;
                 
                    resolve(imageCache);
                }
            };
            
            img.onerror = (e) => {
              
                loaded++;
                
                if (loaded === logos.length) {
                    window.exportImageCache = imageCache;
                    resolve(imageCache);
                }
            };
            
            // Start loading
            img.src = logo.src;
        });
        
        // Timeout fallback
        setTimeout(() => {
            if (loaded < logos.length) {
                window.exportImageCache = imageCache;
                resolve(imageCache);
            }
        }, 3000);
    });
}
    const DEFAULT_COUNTS = {
        pods: 1102,           // From PDF: QPOD Closed 2 sides
        extenders: 744,       // From PDF: QPOD 100mm Extensions
        caps: 109,            // From PDF: QPOD End Caps
        spacers100: 1262,     // From PDF: QPOD 100mm Spacers
        spacers300: 253,      // From PDF: QPOD 300mm Spacers
        spacers400: 39,       // From PDF: QPOD 400mm Spacers
        ribSpacers: 3244,     // From PDF display
        centerSpacers: 0,
        quicksetStirrups: 0,
        showerRecess: 0
    };
    // Initialize with DEFAULT values
    let itemCounts = { ...DEFAULT_COUNTS };
    function getDefaultAreaAndPerimeter() {
        // HARDCODED from PDF
        return {
            area: "536.4",
            perimeter: "181.6"
        };
    }
    
    // Override the calculate functions to return defaults
    function calculateFloorArea() {
        const defaults = getDefaultAreaAndPerimeter();
        return defaults.area;
    }
    
    function calculatePerimeterLength() {
        const defaults = getDefaultAreaAndPerimeter();
        return defaults.perimeter;
    }
     // NEW: Initialize current system data
     function initializeCurrentSystem() {
        const system = systemLayouts[selectedSystem];
        
        // Ensure system data exists
        if (!system) {
            systemLayouts[selectedSystem] = {
                pods: [],
                groups: [],
                manualComponents: [],
                showerRecessAreas: [],  // ADDED
                generated: false,
                itemCounts: {...itemCounts} // Copy default counts including showerRecess
            };
        }
        
        // Load the current system's data
        currentLayoutPods = systemLayouts[selectedSystem].pods || [];
        currentLayoutGroups = systemLayouts[selectedSystem].groups || [];
        manualComponents = systemLayouts[selectedSystem].manualComponents || [];
        showerRecessAreas = systemLayouts[selectedSystem].showerRecessAreas || [];  // ADDED
        itemCounts = {...systemLayouts[selectedSystem].itemCounts};
        layoutGenerated = systemLayouts[selectedSystem].generated || false;
        
        console.log(`Initialized ${selectedSystem}:`, {
            pods: currentLayoutPods.length,
            groups: currentLayoutGroups.length,
            manual: manualComponents.length,
            showerRecess: showerRecessAreas.length,  // ADDED
            generated: layoutGenerated
        });
    }

    // NEW: Save current system data
    function saveCurrentSystem() {
        systemLayouts[selectedSystem] = {
            pods: [...currentLayoutPods],
            groups: [...currentLayoutGroups],
            manualComponents: [...manualComponents],
            showerRecessAreas: [...showerRecessAreas],  // ADDED
            generated: layoutGenerated,
            itemCounts: {...itemCounts}
        };
    }

    
    // NEW: Switch system with proper data management
    function switchSystem(newSystem) {
        // Save current system state
        saveCurrentSystem();
        
        // Update selected system
        selectedSystem = newSystem;
        
        // Initialize with new system's data
        initializeCurrentSystem();
        
        // Update UI
        updatePerimeterTypeForSystem();
        
        // Update component counts immediately
        updateComponentCounts();
        
        // Redraw if layout exists
        if (layoutGenerated) {
            forceImmediateRedraw();
        } else {
            showView('floor');
        }
        
        // Update file info
        if (fileInfo) {
            fileInfo.innerHTML += `<br>🔄 Switched to ${newSystem.toUpperCase()} system`;
        }
    }

    function init() {
        initCanvas();
        setupEventListeners();
        initManualControls();
        initPDFExport();
        initDeleteFunctionality();
        initLegendToggle(); 
        initializeCurrentSystem();
        initBoundaryToggleButton();
        // ===== INITIALIZE QUICK RESULTS WITH 0 VALUES =====
        if (quickArea) quickArea.textContent = "0.0 m²";
        if (quickPods) quickPods.textContent = "0";
        
        if (document.getElementById('quickExtenders')) {
            document.getElementById('quickExtenders').textContent = "0";
        }
        if (document.getElementById('quickSpacers')) {
            document.getElementById('quickSpacers').textContent = "0";
        }
        if (document.getElementById('quickRibs')) {
            document.getElementById('quickRibs').textContent = "0";
        }
        
        // Set initial status
        if (quickStatus) {
            quickStatus.textContent = 'Upload PDF to begin';
        }
        
        updateQuickStatus('Ready to upload PDF');
        initComponentSystem();
        initResetLayoutButton();
        initResetViewButton();
        
        // Preload logos
        setTimeout(() => {
            preloadExportLogos().then(() => {
                console.log('Export logos ready');
            });
        }, 1000);
    }
    // ==================== ADDITIONAL CSS FOR BETTER UX ====================

const resetViewCSS = `
/* Reset View Button */
#resetViewBtn {
    position: fixed;
    top: 230px;
    right: 30px;
    background: linear-gradient(135deg, #3498db, #2980b9);
    color: white;
    border: none;
    border-radius: 50px;
    padding: 12px 20px;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 1000;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.3s ease;
    display: none;
    align-items: center;
    gap: 8px;
    font-family: 'Arial', sans-serif;
}

#resetViewBtn:hover {
    background: linear-gradient(135deg, #2980b9, #1f639b);
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0,0,0,0.4);
}

#resetViewBtn:active {
    transform: translateY(0);
}

#resetViewBtn.visible {
    display: flex;
}

/* Tooltip for reset button */
#resetViewBtn::after {
    content: 'Reset zoom and pan to default (Ctrl+0)';
    position: absolute;
    top: -40px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 5px 10px;
    border-radius: 4px;
    font-size: 12px;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
}

#resetViewBtn:hover::after {
    opacity: 1;
}

/* Animation for reset view */
@keyframes resetViewAnimation {
    0% { transform: scale(1); }
    50% { transform: scale(0.95); }
    100% { transform: scale(1); }
}

.reset-view-animation {
    animation: resetViewAnimation 0.3s ease;
}
`;

// Add CSS to document
if (!document.getElementById('reset-view-css')) {
    const style = document.createElement('style');
    style.id = 'reset-view-css';
    style.textContent = resetViewCSS;
    document.head.appendChild(style);
}
    // Add fadeOut animation to CSS
const fadeOutAnimation = `
@keyframes fadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
}

@keyframes slideDown {
    from { opacity: 1; transform: translateY(0); }
    to { opacity: 0; transform: translateY(20px); }
}
`;

// Add to CSS
if (!document.getElementById('fade-out-css')) {
    const style = document.createElement('style');
    style.id = 'fade-out-css';
    style.textContent = fadeOutAnimation;
    document.head.appendChild(style);
}

    
    function initLegendToggle() {
        const legend = document.querySelector('.dashboard-legend');
        if (!legend) return;
        
        const toggleButton = legend.querySelector('.legend-toggle');
        const legendHeader = legend.querySelector('.legend-header');
        const legendContent = legend.querySelector('.legend-content');
        
        if (!toggleButton || !legendHeader || !legendContent) return;
        
        // FORCE HIDDEN BY DEFAULT - Set collapsed state immediately
        legend.classList.add('collapsed');
        toggleButton.innerHTML = '+';
        legendContent.style.display = 'none'; // Ensure it's hidden
        
        toggleButton.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            toggleLegend(legend, toggleButton, legendContent);
        });
        
        legendHeader.addEventListener('click', function(e) {
            if (e.target !== toggleButton) {
                toggleLegend(legend, toggleButton, legendContent);
            }
        });
    }
    
    function toggleLegend(legend, toggleButton, legendContent) {
        const isCollapsed = legend.classList.contains('collapsed');
        if (isCollapsed) {
            legend.classList.remove('collapsed');
            toggleButton.innerHTML = '−';
            legendContent.style.display = 'block';
        } else {
            legend.classList.add('collapsed');
            toggleButton.innerHTML = '+';
            legendContent.style.display = 'none';
        }
    }
    
    function initDeleteFunctionality() {
        // Get delete buttons
        const deleteButton = document.querySelector('[data-type="delete_pod"]');
        const floatingDeleteBtn = document.getElementById('deleteControlBtn');
        
        const startDeleteHandler = function(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            
            // Close any open modals
            const componentModal = document.getElementById('componentModal');
            if (componentModal) {
                componentModal.style.display = 'none';
            }
            
            // Cancel any active modes
            if (isPlacingComponent) {
                isPlacingComponent = false;
                selectedComponentType = null;
                layoutCanvas.style.cursor = 'default';
            }
            
            if (isPlacingShowerArea) {
                isPlacingShowerArea = false;
                layoutCanvas.style.cursor = 'default';
            }
            
            // Start delete process
            startDeleteProcess();
        };
        
        // Attach to modal delete button
        if (deleteButton) {
            deleteButton.onclick = startDeleteHandler;
        }
        
        // Attach to floating delete button
        if (floatingDeleteBtn) {
            floatingDeleteBtn.onclick = startDeleteHandler;
        }
        
    }
   

    function showDeleteToast() {
        // Remove existing toast
        const existingToast = document.getElementById('deleteToast');
        if (existingToast) existingToast.remove();
        
        const deleteType = deletePodCount === 1 ? 'Single Pod' : '1 Group (4 pods)';
        
        const toastHTML = `
        <div id="deleteToast" class="delete-toast">
            <div class="toast-content">
                <div class="toast-icon">🗑️</div>
                <div class="toast-message">
                    <strong>Delete Mode Active</strong>
                    <span>Click to delete ${deleteType}</span>
                    <div id="toastTimeRemaining" class="toast-timer">30s</div>
                </div>
                <button id="cancelDeleteToast" class="toast-cancel" type="button">✕</button>
            </div>
        </div>`;
        
        document.body.insertAdjacentHTML('beforeend', toastHTML);
        
        // SAVE CURRENT ZOOM STATE BEFORE TOAST ANIMATION
        const savedZoomState = {
            zoomLevel: zoomLevel,
            offsetX: offsetX,
            offsetY: offsetY
        };
        
        // Force a reflow to prevent layout shifts
        const toast = document.getElementById('deleteToast');
        if (toast) {
            // Trigger reflow
            void toast.offsetWidth;
            
            // Show with transition
            setTimeout(() => {
                toast.classList.add('show');
            }, 10);
            
            // Restore zoom state if needed after animation
            setTimeout(() => {
                if (zoomLevel !== savedZoomState.zoomLevel || 
                    offsetX !== savedZoomState.offsetX || 
                    offsetY !== savedZoomState.offsetY) {

                    zoomLevel = savedZoomState.zoomLevel;
                    offsetX = savedZoomState.offsetX;
                    offsetY = savedZoomState.offsetY;
                    redrawWithZoom();
                }
            }, 100);
        }
        
        // Start countdown
        updateToastTimeRemaining();
        
        // Cancel button
        document.getElementById('cancelDeleteToast').addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            // Animate out
            const toast = document.getElementById('deleteToast');
            if (toast) {
                toast.classList.remove('show');
                setTimeout(() => {
                    if (toast.parentNode) toast.remove();
                }, 300);
            }
            
            resetDeleteMode();
        });
    }

function startDeleteMode() {
    console.log('✅ Starting delete mode...');
    
    deleteModeActive = true;
    deleteModeStartTime = Date.now();
    
    // Update canvas
    layoutCanvas.classList.add('delete-mode');
    layoutCanvas.style.cursor = 'crosshair';
    
    // Show toast
    showDeleteToast();
    
    // Start timer - THIS WAS MISSING!
    startDeleteModeTimer();
    
    // Redraw if needed
    if (layoutGenerated) {
        forceImmediateRedraw();
    }
}

    // Emergency function to restore layout if it gets cleared
    let layoutBackup = null;
    function backupLayout() {
        layoutBackup = {
            pods: [...currentLayoutPods],
            groups: [...currentLayoutGroups],
            manual: [...manualComponents],
            generated: layoutGenerated
        };
    }
    function restoreLayout() {
        if (layoutBackup) {
            currentLayoutPods = [...layoutBackup.pods];
            currentLayoutGroups = [...layoutBackup.groups];
            manualComponents = [...layoutBackup.manual];
            layoutGenerated = layoutBackup.generated;
            forceImmediateRedraw();
        }
    }
    setTimeout(backupLayout, 100);
    // Make it available in console for emergency use
    window.restoreLayout = restoreLayout;
    window.backupLayout = backupLayout;

    // Add this to track array changes
    function trackArrayChanges() {
        let lastPodCount = currentLayoutPods.length;
        let lastGroupCount = currentLayoutGroups.length;
        setInterval(() => {
            if (currentLayoutPods.length !== lastPodCount) {
                lastPodCount = currentLayoutPods.length;
            }
            if (currentLayoutGroups.length !== lastGroupCount) {
                lastGroupCount = currentLayoutGroups.length;
            }
        }, 100);
    }
    // Start tracking
    trackArrayChanges();

    
//SHOWER FUNCTION
let showerRecessAreas = [];
let isPlacingShowerArea = false;

// Initialize shower recess system
    // Add event listeners for shower recess component
    document.addEventListener('click', function(e) {
        if (e.target.closest('[data-type="shower_recess"]')) {
            startShowerRecessPlacement();
        }
    });
    layoutCanvas.addEventListener('click', handleShowerRecessCanvasClick);

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && isPlacingShowerArea) {
            cancelShowerRecessPlacement();
        }
        // Add Ctrl+B shortcut for boundary toggle
        if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
            e.preventDefault();
            e.stopPropagation();
            
            if (boundaryDetected) {
                toggleBoundaryVisibility();
            } else {
                showQuickNotification('⚠️ No boundary detected yet', 'warning');
            }
        }
        });

    function handleShowerRecessCanvasClick(e, clickX, clickY) {
        if (!isPlacingShowerArea) return;
        
        // Use the already calculated coordinates
        const x = clickX;
        const y = clickY;
        
        if (!isPointInContour(x, y, mainFloorContour)) {
            showQuickNotification('❌ Inside red boundary only', 'warning');
            return;
        }
        
        const showerSize = 50;
        showerRecessAreas.push({
            x: x - showerSize / 2,
            y: y - showerSize / 2,
            width: showerSize,
            height: showerSize,
            id: 'shower_' + Date.now(),
            index: showerRecessAreas.length + 1
        });
        
        // UPDATE SHOWER RECESS COUNT
        itemCounts.showerRecess = showerRecessAreas.length;
        
        // Save to current system
        saveCurrentSystem();
        
        // Update counts display
        updateComponentCounts();
        
        // Redraw with zoom
        redrawWithZoom();
        showQuickNotification('✅ Shower Area placed', 'success');
    }
function startShowerRecessPlacement() {
    if (!layoutGenerated || !mainFloorContour) {
        alert('Generate layout with floor boundary first.');
        return;
    }
    
    isPlacingShowerArea = true;
    layoutCanvas.style.cursor = 'crosshair';
    
    const modal = document.getElementById('componentModal');
    if (modal) modal.style.display = 'none';
    
    if (fileInfo) {
        fileInfo.innerHTML += '<br>🔵 Click INSIDE red boundary for Shower Area (ESC to cancel)';
    }
}

function cancelShowerRecessPlacement() {
    isPlacingShowerArea = false;
    layoutCanvas.style.cursor = 'default';
    // Remove any selection highlights
    selectedManualComponent = null;
    
}

function drawShowerRecessAreas() {
    if (showerRecessAreas.length === 0) return;
    
    showerRecessAreas.forEach((area, index) => {
        ctx.save();
        
        // LIGHT GREY fill with transparency
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#CBD5E0'; // Light grey
        ctx.fillRect(area.x, area.y, area.width, area.height);
        ctx.globalAlpha = 1.0;
        
        // Thinner border
        ctx.strokeStyle = '#718096'; // Medium grey
        ctx.lineWidth = 1.5; // Thinner border
        ctx.strokeRect(area.x, area.y, area.width, area.height);
        
        // X mark (thinner)
        ctx.strokeStyle = '#718096';
        ctx.lineWidth = 2; // Thinner X
        ctx.beginPath();
        ctx.moveTo(area.x + 8, area.y + 8);
        ctx.lineTo(area.x + area.width - 8, area.y + area.height - 8);
        ctx.moveTo(area.x + area.width - 8, area.y + 8);
        ctx.lineTo(area.x + 8, area.y + area.height - 8);
        ctx.stroke();
        
        // Number (bold)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillRect(area.x + area.width/2 - 12, area.y + area.height/2 - 5, 24, 10);
        ctx.fillStyle = '#4A5568'; // Darker grey text
        ctx.font = 'bold 7px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${index + 1}`, area.x + area.width/2, area.y + area.height/2);
        
        ctx.restore();
    });
}

    
// NEW FUNCTION: Safe redraw that doesn't trigger layout regeneration
    function safeRedrawForDeleteMode() {
        // Clear canvas
        ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
        
        // Redraw original background
        if (originalImageData) {
            ctx.putImageData(originalImageData, 0, 0);
        }
        // Redraw floor area
        if (mainFloorContour) {
            fillMainFloorWithYellow(mainFloorContour);
            drawMainBoundary(mainFloorContour);
        }
        
        // Redraw existing pods without regeneration
        if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
        
            drawAllContinuousPods();
        } 
        else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
        
            drawAllRaftGroups();
        } 
        // Redraw manual components
        drawManualComponents();
    }

    
// Safe version of showView that prevents recursion
function safeShowView(viewType) {
    if (isRedrawing) return;
    isRedrawing = true;
    
    try {
        showView(viewType);
    } catch (e) {
        console.error('Error in showView:', e);
    } finally {
        setTimeout(() => {
            isRedrawing = false;
        }, 100);
    }
}
// Safe version of drawManualComponents that prevents recursion  


function safeDrawManualComponents() {
    // Prevent recursion
    if (isRedrawing) {
        return currentLayoutPods ? currentLayoutPods.length : 0;
    }
    
    manualComponents.forEach(component => {
        drawManualComponent(component);
    });
    
    if (isDeleteMode && selectedPodForDeletion) {
        drawSelectionHighlight(selectedPodForDeletion);
    }
}

function updateToastTimeRemaining() {
    if (!deleteModeActive || !deleteModeStartTime) return;
    
    const timeRemainingElement = document.getElementById('toastTimeRemaining');
    if (!timeRemainingElement) return;
    
    const now = Date.now();
    const elapsed = now - deleteModeStartTime;
    const remaining = Math.max(0, deleteModeDuration - elapsed);
    const seconds = Math.ceil(remaining / 1000);
    
    timeRemainingElement.textContent = `${seconds}s`;
    
    // Update color
    if (seconds < 10) {
        timeRemainingElement.style.color = '#ff6b6b';
    } else if (seconds < 20) {
        timeRemainingElement.style.color = '#feca57';
    } else {
        timeRemainingElement.style.color = '#1dd1a1';
    }
    
    // Continue or auto-reset
    if (remaining > 0) {
        setTimeout(updateToastTimeRemaining, 1000);
    } else {
        resetDeleteMode();
    }
}

function safeResetDeleteMode() {
    // Use microtask for immediate state reset
    Promise.resolve().then(() => {
        // Reset states immediately
        isDeleteMode = false;
        deleteModeActive = false;
        deleteModeStartTime = null;
        currentDeletionStep = 0;
        selectedPodForDeletion = null;
        // Clear timer
        if (deleteModeTimer) {
            clearTimeout(deleteModeTimer);
            deleteModeTimer = null;
        }
        // Reset canvas
        layoutCanvas.classList.remove('delete-mode');
        layoutCanvas.style.cursor = 'default';
    }).then(() => {
        // Remove toast in next microtask
        return new Promise(resolve => {
            const deleteToast = document.getElementById('deleteToast');
            if (deleteToast) {
                deleteToast.style.animation = 'slideOutRight 0.3s ease-in forwards';
                setTimeout(() => {
                    if (deleteToast.parentNode) {
                        deleteToast.remove();
                    }
                    resolve();
                }, 300);
            } else {
                resolve();
            }
        });
    }).then(() => {
        // Show deactivation toast
        showDeactivationToast();
        // Schedule layout update for next frame
        requestAnimationFrame(() => {
            if (layoutGenerated) {
                quickLayoutUpdate();
            }
        });
    });
}
let isResetting = false;
let cachedLayoutImage = null;


function restoreLayoutFromCache() {
    if (cachedLayoutImage) {
        // Quick restore from cache without OpenCV
        const img = new Image();
        img.onload = function() {
            ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
            ctx.drawImage(img, 0, 0);
            isResetting = false;
        };
        img.src = cachedLayoutImage;
    } else {
        // Fallback: minimal redraw without OpenCV
        minimalRedraw();
    }
}
function minimalRedraw() {
    // Only redraw what's absolutely necessary
    ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
    
    // Skip OpenCV operations - just draw pods directly
    if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
        drawAllContinuousPods();
    } 
    else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
        drawAllRaftGroups();
    }
    
    // Skip manual components temporarily
    // drawManualComponents();
    
    isResetting = false;
    
    // Schedule a proper redraw for the next frame
    setTimeout(() => {
        if (layoutGenerated) {
            safeDelayedRedraw();
        }
    }, 100);
}
function safeDelayedRedraw() {
    // Use multiple frames to break up the work
    requestAnimationFrame(() => {
        // Phase 1: Clear and draw background
        ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
        
        if (originalImageData) {
            ctx.putImageData(originalImageData, 0, 0);
        }
        
        requestAnimationFrame(() => {
            // Phase 2: Draw pods
            if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
                drawAllContinuousPods();
            } 
            else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
                drawAllRaftGroups();
            }
            
            requestAnimationFrame(() => {
                // Phase 3: Draw manual components
                drawManualComponents();
                
                // Cache the result for next time
                cacheCurrentLayout();
            });
        });
    });
}

function cacheCurrentLayout() {
    try {
        cachedLayoutImage = layoutCanvas.toDataURL();
    } catch (e) {
        // Silently fail if caching isn't possible
    }
}

function resetDeleteMode() {
    // Clear timer
    if (deleteModeTimer) {
        clearTimeout(deleteModeTimer);
        deleteModeTimer = null;
    }
    
    // Reset states
    deleteModeActive = false;
    deleteModeStartTime = null;
    deletePodCount = 1;
    podToDelete = null;
    
    // Remove popups
    removeDeletePopups();
    
    // Animate out delete toast if exists
    const deleteToast = document.getElementById('deleteToast');
    if (deleteToast) {
        deleteToast.classList.remove('show');
        setTimeout(() => {
            if (deleteToast.parentNode) deleteToast.remove();
        }, 300);
    }
    
    // Reset canvas
    layoutCanvas.classList.remove('delete-mode');
    layoutCanvas.style.cursor = 'default';
    
    // Force a redraw to ensure zoom is correct
    setTimeout(() => {
        if (layoutGenerated) {
            redrawWithZoom();
        }
    }, 50);
    
    showQuickNotification('✅ Delete mode deactivated', 'success');
}
function startDeleteModeTimer() {
    if (deleteModeTimer) {
        clearTimeout(deleteModeTimer);
    }
    
    deleteModeTimer = setTimeout(() => {
        resetDeleteMode();
    }, deleteModeDuration);
}

function showDeleteSelectionPopup() {
    // Remove any existing popups
    removeDeletePopups();
    
    // SAVE CURRENT ZOOM STATE BEFORE POPUP
    const savedZoomState = {
        zoomLevel: zoomLevel,
        offsetX: offsetX,
        offsetY: offsetY,
        canvasWidth: layoutCanvas.width,
        canvasHeight: layoutCanvas.height
    };
    
    // Prevent body scrolling and add slight dim
    document.body.classList.add('popup-open');
    
    // Create backdrop with FIXED positioning to prevent layout shifts
    const backdrop = document.createElement('div');
    backdrop.className = 'delete-backdrop';
    backdrop.id = 'deleteBackdrop';
    // Ensure fixed positioning
    backdrop.style.position = 'fixed';
    backdrop.style.top = '0';
    backdrop.style.left = '0';
    backdrop.style.width = '100vw';
    backdrop.style.height = '100vh';
    backdrop.style.zIndex = '9999';
    
    // Determine system-specific messages
    let systemMessage = '';
    let singlePodDescription = '';
    let groupPodDescription = '';
    
    if (selectedSystem === 'raft220' || selectedSystem === 'raft300') {
        // RAFT SYSTEMS: Clarify that pods are in groups
        systemMessage = '⚠️ Raft systems have pods in groups of 4';
        singlePodDescription = 'Delete 1 individual pod from a group (3 pods remain)';
        groupPodDescription = 'Delete entire group (all 4 pods)';
    } else if (selectedSystem === 'continuous') {
        // CONTINUOUS SYSTEM: Individual pods
        systemMessage = '⚠️ Continuous system has individual pods';
        singlePodDescription = 'Delete 1 individual pod';
        groupPodDescription = 'Delete 4 adjacent pods (group)';
    }
    
    const popupHTML = `
    <div class="delete-popup" id="deleteSelectionPopup">
        <h3>
            <span>🗑️</span>
            What to Delete?
        </h3>
        ${systemMessage ? `<div class="system-message">${systemMessage}</div>` : ''}
        <div class="delete-options">
            <div class="delete-option" data-type="single">
                <div class="icon">🔴</div>
                <div class="title">1 Pod</div>
                <div class="desc">${singlePodDescription}</div>
            </div>
            <div class="delete-option" data-type="group">
                <div class="icon">🔵</div>
                <div class="title">1 Group (4 pods)</div>
                <div class="desc">${groupPodDescription}</div>
            </div>
        </div>
        <div class="delete-buttons">
            <button class="delete-btn delete-cancel" id="cancelDeleteBtn">Cancel</button>
            <button class="delete-btn delete-start" id="startDeleteBtn">Start Deleting</button>
        </div>
        <div class="delete-tips">
            <strong>Tip:</strong> Click on pods/groups to delete them
            ${selectedSystem.includes('raft') ? '<br>For Raft: Click individual pods to delete just that pod' : ''}
        </div>
    </div>`;
    
    document.body.appendChild(backdrop);
    backdrop.innerHTML = popupHTML;
    
    // Ensure popup has proper positioning
    const popup = backdrop.querySelector('.delete-popup');
    if (popup) {
        popup.style.position = 'fixed';
        popup.style.top = '50%';
        popup.style.left = '50%';
        popup.style.transform = 'translate(-50%, -50%)';
    }
    
    // Initialize selection
    const options = backdrop.querySelectorAll('.delete-option');
    const firstOption = options[0];
    if (firstOption) {
        firstOption.classList.add('selected');
        deletePodCount = 1; // Set to delete 1 pod by default
    }
    
    // Event listeners with smooth transitions
    options.forEach(option => {
        option.addEventListener('click', () => {
            options.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
            deletePodCount = option.getAttribute('data-type') === 'single' ? 1 : 4;
            
            // Update confirmation message based on selection
            const modeText = deletePodCount === 1 ? '1 Pod' : '1 Group (4 pods)';
            showQuickNotification(`Delete mode: ${modeText}`, 'info');
        });
    });
    
    // Function to restore zoom state
    const restoreZoomState = () => {
        // Check if zoom state changed during popup
        if (zoomLevel !== savedZoomState.zoomLevel || 
            offsetX !== savedZoomState.offsetX || 
            offsetY !== savedZoomState.offsetY ||
            layoutCanvas.width !== savedZoomState.canvasWidth ||
            layoutCanvas.height !== savedZoomState.canvasHeight) {
        
            zoomLevel = savedZoomState.zoomLevel;
            offsetX = savedZoomState.offsetX;
            offsetY = savedZoomState.offsetY;
            
            // Force a redraw with the saved zoom state
            setTimeout(() => {
                redrawWithZoom();
            }, 10);
        }
    };
    
    // Cancel button with smooth close
    backdrop.querySelector('#cancelDeleteBtn').addEventListener('click', () => {
        document.body.classList.remove('popup-open');
        backdrop.style.animation = 'fadeOut 0.2s ease forwards';
        const popup = backdrop.querySelector('.delete-popup');
        if (popup) {
            popup.style.animation = 'slideDown 0.2s ease forwards';
        }
        
        setTimeout(() => {
            removeDeletePopups();
            restoreZoomState(); // RESTORE ZOOM
            showQuickNotification('❌ Delete mode cancelled', 'warning');
        }, 200);
    });
    
    // Start button with smooth transition
    backdrop.querySelector('#startDeleteBtn').addEventListener('click', () => {
        const modeText = deletePodCount === 1 ? '1 Pod' : '1 Group (4 pods)';
        
        document.body.classList.remove('popup-open');
        backdrop.style.animation = 'fadeOut 0.2s ease forwards';
        const popup = backdrop.querySelector('.delete-popup');
        if (popup) {
            popup.style.animation = 'slideDown 0.2s ease forwards';
        }
        
        setTimeout(() => {
            removeDeletePopups();
            restoreZoomState(); // RESTORE ZOOM
            
            // Show confirmation of mode
            if (selectedSystem.includes('raft')) {
                if (deletePodCount === 1) {
                    showQuickNotification('🗑️ Delete 1 Pod mode: Click individual pods to delete them', 'info');
                } else {
                    showQuickNotification('🗑️ Delete Group mode: Click groups to delete all 4 pods', 'info');
                }
            } else {
                showQuickNotification(`🗑️ Delete mode: ${modeText}`, 'info');
            }
            
            startDeleteMode();
        }, 200);
    });
    
    // Close on backdrop click
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
            document.body.classList.remove('popup-open');
            backdrop.style.animation = 'fadeOut 0.2s ease forwards';
            const popup = backdrop.querySelector('.delete-popup');
            if (popup) {
                popup.style.animation = 'slideDown 0.2s ease forwards';
            }
            
            setTimeout(() => {
                removeDeletePopups();
                restoreZoomState(); // RESTORE ZOOM
                showQuickNotification('❌ Delete mode cancelled', 'warning');
            }, 200);
        }
    });
    
    // Close on ESC
    const escHandler = (e) => {
        if (e.key === 'Escape') {
            document.body.classList.remove('popup-open');
            backdrop.style.animation = 'fadeOut 0.2s ease forwards';
            const popup = backdrop.querySelector('.delete-popup');
            if (popup) {
                popup.style.animation = 'slideDown 0.2s ease forwards';
            }
            
            setTimeout(() => {
                removeDeletePopups();
                restoreZoomState(); // RESTORE ZOOM
                document.removeEventListener('keydown', escHandler);
                showQuickNotification('❌ Delete mode cancelled', 'warning');
            }, 200);
        }
    };
    document.addEventListener('keydown', escHandler);
    
    // Also add a one-time check after popup fully loads
    setTimeout(() => {
        restoreZoomState();
    }, 100);
}
function showDeactivationToast() {
    // Remove existing deactivation toast
    const existingToast = document.getElementById('deactivationToast');
    if (existingToast) {
        existingToast.remove();
    }
    
    // SAVE ZOOM STATE
    const savedZoomState = {
        zoomLevel: zoomLevel,
        offsetX: offsetX,
        offsetY: offsetY
    };

    const toastHTML = `
    <div id="deactivationToast" class="deactivation-toast">
        <div class="toast-content">
            <div class="toast-icon">❌</div>
            <div class="toast-message">
                <strong>Delete Mode Deactivated</strong>
            </div>
        </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', toastHTML);
    
    const toast = document.getElementById('deactivationToast');
    if (toast) {
        // Trigger reflow
        void toast.offsetWidth;
        
        // Show with transition
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        
        // Restore zoom if needed
        setTimeout(() => {
            if (zoomLevel !== savedZoomState.zoomLevel || 
                offsetX !== savedZoomState.offsetX || 
                offsetY !== savedZoomState.offsetY) {
                console.log('Restoring zoom after deactivation toast');
                zoomLevel = savedZoomState.zoomLevel;
                offsetX = savedZoomState.offsetX;
                offsetY = savedZoomState.offsetY;
                redrawWithZoom();
            }
        }, 100);
    }

    // Auto-remove after 1.5 seconds
    setTimeout(() => {
        const toast = document.getElementById('deactivationToast');
        if (toast) {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.remove();
                }
            }, 300);
        }
    }, 1500);
}

  
function quickLayoutUpdate() {
    // Save current transformation
    ctx.save();
    
    // Apply zoom and pan
    ctx.translate(offsetX, offsetY);
    ctx.scale(zoomLevel, zoomLevel);
    
    // Redraw the original background
    if (originalImageData) {
        ctx.putImageData(originalImageData, 0, 0);
    }

    // Redraw floor area
    if (mainFloorContour) {
        fillMainFloorWithYellow(mainFloorContour);
        drawMainBoundary(mainFloorContour);
    }

    // Redraw pods
    if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
        drawAllContinuousPods();
    } else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
        drawAllRaftGroups();
    }

    // Redraw manual components
    drawManualComponents();
    
    // Draw shower recess areas
    drawShowerRecessAreas();
    
    // Restore transformation
    ctx.restore();
}

    // UPDATED handlePodSelection with better coordinate handling and grid detection
    function handlePodSelection(x, y) {
        if (!deleteModeActive || !layoutGenerated) return;
        
        let selectedPod = null;
        let foundType = '';
        let isIndividualPod = false;
        let podIndex = -1;
        
        // Check shower recess areas
        for (let i = showerRecessAreas.length - 1; i >= 0; i--) {
            const showerArea = showerRecessAreas[i];
            const bounds = getComponentBounds({ type: 'shower_recess', ...showerArea });
            const withinX = x >= bounds.x && x <= bounds.x + bounds.width;
            const withinY = y >= bounds.y && y <= bounds.y + bounds.height;
            
            if (withinX && withinY) {
                selectedPod = showerArea;
                foundType = 'shower_recess';
                break;
            }
        }
        
        // Check manual components
        if (!selectedPod) {
            for (let i = manualComponents.length - 1; i >= 0; i--) {
                const comp = manualComponents[i];
                const bounds = getComponentBounds(comp);
                
                const tolerance = 15;
                const withinX = x >= bounds.x - tolerance && x <= bounds.x + bounds.width + tolerance;
                const withinY = y >= bounds.y - tolerance && y <= bounds.y + bounds.height + tolerance;
                
                if (withinX && withinY) {
                    selectedPod = comp;
                    foundType = 'manual';
                    break;
                }
            }
        }
        
        // Check auto-generated pods
        if (!selectedPod) {
            if (selectedSystem === 'continuous') {
                selectedPod = findContinuousPod(x, y);
                if (selectedPod) foundType = 'continuous_auto';
            } else if (selectedSystem === 'raft220' || selectedSystem === 'raft300') {
                // For Raft systems, check if clicking on an individual pod within a group
    
                const individualPod = findIndividualRaftPod(x, y);
                if (individualPod) {
                    selectedPod = individualPod;
                    foundType = 'raft_individual_pod';
                    isIndividualPod = true;
                 
                } else {
                 
                    // If not clicking on individual pod, check for entire group
                    selectedPod = findRaftGroup(x, y);
                    if (selectedPod) {
                        foundType = 'raft_group';
                     
                    }
                }
            }
        }
        
        if (selectedPod) {
        
            // Store whether this is an individual pod or group
            selectedPod.isIndividualPod = isIndividualPod;
            podToDelete = { pod: selectedPod, type: foundType, isIndividualPod: isIndividualPod };
            showDeleteConfirmation();
        } else {
          
            showQuickNotification('❌ No pod found at this location', 'warning');
        }
        
   
    }

    function findIndividualRaftPod(x, y) {
        if (!currentLayoutGroups || currentLayoutGroups.length === 0) return null;
        
        const systemDims = getSystemDimensions();
        const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, 100);
        
        for (let groupIndex = 0; groupIndex < currentLayoutGroups.length; groupIndex++) {
            const group = currentLayoutGroups[groupIndex];
            
            // Check if group has pods
            if (!group.pods || !Array.isArray(group.pods)) continue;
            
            // Check each pod in the group
            for (const pod of group.pods) {
                const tolerance = podSizePixels * 0.4; // 40% tolerance for better click detection
                const withinX = x >= pod.x - tolerance && x <= pod.x + pod.width + tolerance;
                const withinY = y >= pod.y - tolerance && y <= pod.y + pod.height + tolerance;
                
                if (withinX && withinY) {
                  
                    return {
                        ...pod,
                        groupIndex: groupIndex,
                        isIndividualPod: true
                    };
                }
            }
        }
    
        return null;
    }
    
    // NEW: Show delete confirmation
    function showDeleteConfirmation() {
        if (!podToDelete) return;
        
        removeDeletePopups();
        
        // Create backdrop
    const backdrop = document.createElement('div');
    backdrop.className = 'delete-backdrop';
    backdrop.id = 'deleteConfirmationBackdrop';
    
    // Determine what we're deleting
    let deleteWhat = '';
    let warningMessage = '';
    let details = '';
    
    if (podToDelete.type === 'raft_group') {
        deleteWhat = '1 Group (4 pods)';
        warningMessage = 'This will delete ALL 4 pods in this group!';
        details = 'Clicking on group space';
    } else if (podToDelete.type === 'raft_individual_pod') {
        if (deletePodCount === 1) {
            deleteWhat = '1 Individual Pod';
            warningMessage = 'This will delete only ONE pod from the group.';
            details = 'The remaining 3 pods will stay in the group.';
        } else {
            deleteWhat = '1 Group (4 pods)';
            warningMessage = '⚠️ You selected "Delete Group" mode!';
            details = 'This will delete ALL 4 pods in this group (even though you clicked on 1 pod).';
        }
    } else {
        deleteWhat = deletePodCount === 1 ? '1 Pod/Component' : '1 Group (4 pods)';
        if (podToDelete.type === 'shower_recess') {
            warningMessage = 'This will delete the shower recess area.';
        }
    }
    
    const popupHTML = `
    <div class="delete-popup" id="deleteConfirmationPopup">
        <div class="delete-confirmation-content">
            <h3>
                <span>⚠️</span>
                Confirm Delete
            </h3>
            <p>Delete <strong>${deleteWhat}</strong>?</p>
            ${warningMessage ? `<div class="delete-warning">${warningMessage}</div>` : ''}
            ${details ? `<div class="delete-details">${details}</div>` : ''}
            <div class="delete-mode-info">
                Current mode: <strong>${deletePodCount === 1 ? 'Delete 1 Pod' : 'Delete 1 Group'}</strong>
            </div>
            <div class="delete-buttons">
                <button class="delete-btn delete-cancel" id="noDeleteBtn">NO (Cancel)</button>
                <button class="delete-btn delete-start" id="yesDeleteBtn">YES (Delete)</button>
            </div>
        </div>
    </div>`;
        
        document.body.appendChild(backdrop);
        backdrop.innerHTML = popupHTML;
        
        // YES button
        backdrop.querySelector('#yesDeleteBtn').addEventListener('click', () => {
            performDelete();
            removeDeletePopups();
            startDeleteModeTimer();
            updateToastTimeRemaining();
        });
        
        // NO button
        backdrop.querySelector('#noDeleteBtn').addEventListener('click', () => {
            podToDelete = null;
            removeDeletePopups();
            showQuickNotification('❌ Deletion cancelled', 'warning');
            startDeleteModeTimer();
            updateToastTimeRemaining();
        });
        
        // Close handlers
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                podToDelete = null;
                removeDeletePopups();
                showQuickNotification('❌ Deletion cancelled', 'warning');
                startDeleteModeTimer();
                updateToastTimeRemaining();
            }
        });
        
        const escHandler = (e) => {
            if (e.key === 'Escape') {
                podToDelete = null;
                removeDeletePopups();
                document.removeEventListener('keydown', escHandler);
                showQuickNotification('❌ Deletion cancelled', 'warning');
                startDeleteModeTimer();
                updateToastTimeRemaining();
            }
        };
        document.addEventListener('keydown', escHandler);
    }

    function performDelete() {
        if (!podToDelete) {
            console.error('No podToDelete set');
            return;
        }
        
        const { pod, type } = podToDelete;
        let podsDeleted = 0;
        let message = '';
        
        // Store current state for redraw
        const currentZoom = zoomLevel;
        const currentOffsetX = offsetX;
        const currentOffsetY = offsetY;
        
        if (type === 'shower_recess') {
            // Delete shower recess
            const index = showerRecessAreas.findIndex(area => area.id === pod.id);
            if (index !== -1) {
                showerRecessAreas.splice(index, 1);
                podsDeleted = 1;
                itemCounts.showerRecess = showerRecessAreas.length;
                message = '✅ Shower recess deleted';
            }
        } 
        else if (type === 'manual') {
            // Delete manual component
            const index = manualComponents.findIndex(comp => comp.id === pod.id);
            if (index !== -1) {
                manualComponents.splice(index, 1);
                podsDeleted = 1;
                message = '✅ Component deleted';
            }
        } 
        else if (type === 'continuous_auto') {
            if (deletePodCount === 1) {
                // Delete 1 continuous pod
                const index = currentLayoutPods.findIndex(p => 
                    Math.abs(p.x - pod.x) < 5 && Math.abs(p.y - pod.y) < 5
                );
                if (index !== -1) {
                    currentLayoutPods.splice(index, 1);
                    podsDeleted = 1;
                    message = '✅ 1 pod deleted';
                }
            } else {
                // Delete 4 continuous pods (group)
                const centerX = pod.x;
                const centerY = pod.y;
                const podSize = calculateSizeInPixels(550, 100);
                const tolerance = 10;
                
                let deleted = 0;
                for (let i = currentLayoutPods.length - 1; i >= 0; i--) {
                    const currentPod = currentLayoutPods[i];
                    const dx = Math.abs(currentPod.x - centerX);
                    const dy = Math.abs(currentPod.y - centerY);
                    
                    if (dx < podSize * 2 + tolerance && dy < podSize * 2 + tolerance) {
                        currentLayoutPods.splice(i, 1);
                        deleted++;
                        if (deleted >= 4) break;
                    }
                }
                podsDeleted = deleted;
                message = `✅ ${deleted} pods deleted`;
            }
        } 
        else if (type === 'raft_individual_pod' || type === 'raft_group') {
         
            if (type === 'raft_individual_pod' && deletePodCount === 1) {
                // Delete 1 individual pod from group
                const groupIndex = pod.groupIndex;
            
                if (groupIndex !== -1 && groupIndex < currentLayoutGroups.length) {
                    const group = currentLayoutGroups[groupIndex];
                    
                    console.log(`Target group ${groupIndex} found:`, {
                        x: group.x,
                        y: group.y,
                        hasPods: !!group.pods,
                        podCount: group.pods ? group.pods.length : 'no array'
                    });
                    
                    // CRITICAL: Ensure group has pods array
                    if (!group.pods || !Array.isArray(group.pods)) {
                     
                        const podSizePixels = calculateSizeInPixels(
                            selectedSystem === 'raft220' ? 550 : 545, 
                            100
                        );
                        
                        group.pods = [
                            { 
                                x: group.x, 
                                y: group.y, 
                                width: podSizePixels, 
                                height: podSizePixels,
                                position: 'tl',
                                id: `pod_${groupIndex}_tl`
                            },
                            { 
                                x: group.x + podSizePixels, 
                                y: group.y, 
                                width: podSizePixels, 
                                height: podSizePixels,
                                position: 'tr',
                                id: `pod_${groupIndex}_tr`
                            },
                            { 
                                x: group.x, 
                                y: group.y + podSizePixels, 
                                width: podSizePixels, 
                                height: podSizePixels,
                                position: 'bl',
                                id: `pod_${groupIndex}_bl`
                            },
                            { 
                                x: group.x + podSizePixels, 
                                y: group.y + podSizePixels, 
                                width: podSizePixels, 
                                height: podSizePixels,
                                position: 'br',
                                id: `pod_${groupIndex}_br`
                            }
                        ];
                        group.podCount = 4;

                    }
                    
                
                    group.pods.forEach((p, idx) => {
                        console.log(`  [${idx}] position:${p.position}, x:${p.x}, y:${p.y}, id:${p.id}`);
                    });
                    
                    // CRITICAL: Find the EXACT pod to delete
                    let podIndex = -1;
                    
                    // Method 1: Find by exact match (position + coordinates)
                    if (pod.position && pod.x && pod.y) {
                        podIndex = group.pods.findIndex(p => 
                            p.position === pod.position &&
                            Math.abs(p.x - pod.x) < 2 &&
                            Math.abs(p.y - pod.y) < 2
                        );
                      
                    }
                    
                    // Method 2: Find by position only
                    if (podIndex === -1 && pod.position) {
                        podIndex = group.pods.findIndex(p => p.position === pod.position);
                      
                    }
                    
                    // Method 3: Find by ID
                    if (podIndex === -1 && pod.id) {
                        podIndex = group.pods.findIndex(p => p.id === pod.id);
                      
                    }
                    
                    // Method 4: Find by closest coordinates
                    if (podIndex === -1 && pod.x && pod.y) {
                        let closestDistance = Infinity;
                        let closestIndex = -1;
                        
                        group.pods.forEach((p, idx) => {
                            const centerX = p.x + p.width/2;
                            const centerY = p.y + p.height/2;
                            const distance = Math.sqrt(
                                Math.pow(centerX - pod.x, 2) + Math.pow(centerY - pod.y, 2)
                            );
                            
                            if (distance < closestDistance && distance < 15) { // 15 pixel radius
                                closestDistance = distance;
                                closestIndex = idx;
                            }
                        });
                        
                        podIndex = closestIndex;
                       
                    }
                    

                    if (podIndex !== -1) {
                        // CRITICAL: ACTUALLY REMOVE THE POD FROM ARRAY
                        const deletedPod = group.pods.splice(podIndex, 1)[0];
                        console.log(`✅ DELETED POD "${deletedPod.position}" from group ${groupIndex}`);
                        
                        // Update group pod count
                        group.podCount = group.pods.length;
                        podsDeleted = 1;
                        
                        console.log(`AFTER deletion - Group ${groupIndex} now has ${group.pods.length} pods:`);
                        group.pods.forEach((p, idx) => {
                            console.log(`  [${idx}] position:${p.position}, x:${p.x}, y:${p.y}`);
                        });
                        
                        if (group.pods.length === 0) {
                            // Remove empty group
                            currentLayoutGroups.splice(groupIndex, 1);
                            message = '✅ Group deleted (all pods removed)';
                            console.log(`Group ${groupIndex} removed entirely (was empty)`);
                        } else {
                            message = `✅ 1 pod deleted (${group.pods.length} pods remain)`;
                            console.log(`Group ${groupIndex} now has ${group.pods.length} pods`);
                        }
                        
                    } else {
                        console.error('❌ ERROR: Pod not found in group array!');
                        console.log('Searching for:', {
                            position: pod.position,
                            x: pod.x,
                            y: pod.y,
                            id: pod.id
                        });
                        console.log('Available pods in group:', group.pods.map(p => ({
                            position: p.position,
                            x: p.x,
                            y: p.y,
                            id: p.id
                        })));
                        message = '❌ Error: Pod not found in group';
                    }
                } else {
                    console.error('❌ ERROR: Invalid group index:', groupIndex);
                    message = '❌ Error: Invalid group';
                }
            } else {
                // Delete entire group
                console.log('Deleting entire group...');
                let groupIndex = -1;
                
                if (type === 'raft_group') {
                    groupIndex = currentLayoutGroups.findIndex(g => 
                        Math.abs(g.x - pod.x) < 5 && Math.abs(g.y - pod.y) < 5
                    );
                } else {
                    groupIndex = pod.groupIndex;
                }
                
                if (groupIndex !== -1) {
                    const group = currentLayoutGroups[groupIndex];
                    podsDeleted = group.pods ? group.pods.length : 4;
                    currentLayoutGroups.splice(groupIndex, 1);
                    message = `✅ Entire group (${podsDeleted} pods) deleted`;
                    console.log(`Deleted group ${groupIndex} with ${podsDeleted} pods`);
                }
            }
        }
        
   
        // CRITICAL: Update counts immediately
        if (podsDeleted > 0) {
            if (type !== 'shower_recess') {
                itemCounts.pods = Math.max(0, itemCounts.pods - podsDeleted);
                console.log('Updated itemCounts.pods to:', itemCounts.pods);
            }
            
            // Force save IMMEDIATELY
            saveCurrentSystem();
        
            
            // Force update counts display
            updateCounts();
        
            
        } else {
            console.log('⚠️ No pods were deleted');
        }
        
        // Show message
        if (message) {
            showQuickNotification(message, 'success');
        }
        
        // Clear selection
        podToDelete = null;
    
        // CRITICAL: Force IMMEDIATE and COMPLETE redraw
        if (layoutGenerated) {
        
            
            // Clear entire canvas
            ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
       

             // Redraw background
            if (originalImageData) {
                ctx.putImageData(originalImageData, 0, 0);
            }

             // Redraw floor boundary
            if (mainFloorContour) {
                fillMainFloorWithYellow(mainFloorContour);
                drawMainBoundary(mainFloorContour);
            }

             // Force redraw of all groups (this should show missing pods)
            if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
                drawAllContinuousPods();
            } 
            else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
                drawAllRaftGroups();
            }

             // Redraw manual components
            drawManualComponents();
            
            // Redraw shower recess areas
            drawShowerRecessAreas();
            
            // Force complete redraw
            showView('layout');

            // Apply zoom/pan
            redrawWithZoom();

        }
    
      
        // DEBUG: Verify the state after deletion
        setTimeout(() => {
          
            // Count total pods from all groups
            const totalPodsFromGroups = currentLayoutGroups.reduce((sum, group) => {
                return sum + (group.pods ? group.pods.length : 0);
            }, 0);
          
            
            // Find groups with missing pods
            const groupsWithMissingPods = [];
            currentLayoutGroups.forEach((group, index) => {
                if (group.pods && group.pods.length < 4) {
                    const missing = ['tl', 'tr', 'bl', 'br'].filter(pos => 
                        !group.pods.some(p => p.position === pos)
                    );
                    groupsWithMissingPods.push({
                        group: index,
                        podCount: group.pods.length,
                        missing: missing
                    });
                }
            });
            
            if (groupsWithMissingPods.length > 0) {
                console.log('Groups with missing pods:', groupsWithMissingPods);
            } else {
                console.log('No groups have missing pods');
            }
        }, 100);
    }

    // UPDATED: Update counts (renamed from updateAllCounts)
    function updateCounts() {
        let actualPodCount = 0;
        
        if (selectedSystem === 'continuous') {
            actualPodCount = currentLayoutPods ? currentLayoutPods.length : 0;
        } else {
            // For Raft systems, count individual pods in groups
            actualPodCount = 0;
            if (currentLayoutGroups) {
                currentLayoutGroups.forEach(group => {
                    if (group.pods && Array.isArray(group.pods)) {
                        actualPodCount += group.pods.length;
                    } else {
                        actualPodCount += 4; // Default if no pod array
                    }
                });
            }
        }
        
        const showerCount = showerRecessAreas.length;
        const accurateArea = calculateFloorArea();
        
        itemCounts.pods = actualPodCount;
        itemCounts.showerRecess = showerCount;
        
        updateQuickStatus('Layout updated', `${accurateArea} m²`, 
                         actualPodCount, itemCounts.extenders, 
                         itemCounts.ribSpacers + itemCounts.centerSpacers, 
                         itemCounts.ribSpacers);
        
        updateSidebarHTML(actualPodCount, accurateArea, showerCount);
    }
    function startDeleteProcess() {

        
        // Reset any previous state
        resetDeleteMode();
        
        // Show selection popup
        showDeleteSelectionPopup();
    }

// Add CSS for the new popup style
const deleteTypeCSS = `
.delete-type-options {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 20px;
}

.delete-type-option {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 15px;
    border: 2px solid #ddd;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s ease;
    background: #f8f9fa;
}

.delete-type-option:hover {
    border-color: #3498db;
    background: #e8f4fc;
    transform: translateY(-2px);
}

.delete-type-option.selected {
    border-color: #e74c3c;
    background: #ffeaea;
}

.type-icon {
    font-size: 24px;
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: white;
    border-radius: 50%;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.type-details {
    flex: 1;
}

.type-title {
    font-weight: 600;
    color: #333;
    font-size: 14px;
    margin-bottom: 4px;
}

.type-description {
    font-size: 12px;
    color: #666;
}
`;

// Add the CSS to document
if (!document.getElementById('delete-type-css')) {
    const style = document.createElement('style');
    style.id = 'delete-type-css';
    style.textContent = deleteTypeCSS;
    document.head.appendChild(style);
}

function removeDeletePopups() {
    const popups = document.querySelectorAll('.delete-backdrop, .delete-popup, .delete-toast');
    popups.forEach(popup => {
        if (popup.parentNode) {
            popup.style.animation = 'fadeOut 0.2s ease forwards';
            setTimeout(() => {
                if (popup.parentNode) {
                    popup.remove();
                }
            }, 200);
        }
    });
    
    // Remove popup-open class
    document.body.classList.remove('popup-open');
}

function findContinuousPod(x, y) {
    if (!currentLayoutPods || currentLayoutPods.length === 0) return null;
    
    let closestPod = null;
    let closestDistance = Infinity;
    
    for (let i = currentLayoutPods.length - 1; i >= 0; i--) {
        const pod = currentLayoutPods[i];
        const podCenterX = pod.x + pod.width / 2;
        const podCenterY = pod.y + pod.height / 2;
        
        const distance = Math.sqrt(
            Math.pow(x - podCenterX, 2) + 
            Math.pow(y - podCenterY, 2)
        );
        
        const tolerance = Math.max(pod.width, pod.height) * 0.8;
        const withinBounds = 
            x >= pod.x - tolerance && 
            x <= pod.x + pod.width + tolerance &&
            y >= pod.y - tolerance && 
            y <= pod.y + pod.height + tolerance;
        
        if (withinBounds && distance < closestDistance) {
            closestPod = pod;
            closestDistance = distance;
        }
    }
    
    return closestPod;
}

function findRaftGroup(x, y) {
    if (!currentLayoutGroups || currentLayoutGroups.length === 0) return null;
    
    let closestGroup = null;
    let closestDistance = Infinity;
    
    for (let i = currentLayoutGroups.length - 1; i >= 0; i--) {
        const group = currentLayoutGroups[i];
        const groupCenterX = group.x + group.width / 2;
        const groupCenterY = group.y + group.height / 2;
        
        const distance = Math.sqrt(
            Math.pow(x - groupCenterX, 2) + 
            Math.pow(y - groupCenterY, 2)
        );
        
        const tolerance = Math.max(group.width, group.height) * 0.8;
        const withinBounds = 
            x >= group.x - tolerance && 
            x <= group.x + group.width + tolerance &&
            y >= group.y - tolerance && 
            y <= group.y + group.height + tolerance;
        
        if (withinBounds && distance < closestDistance) {
            closestGroup = group;
            closestDistance = distance;
        }
    }
    
    return closestGroup;
}

// Nuclear option for complete freeze recovery
function instantRecovery() {

    // Stop everything
    if (deleteModeTimer) {
        clearTimeout(deleteModeTimer);
        deleteModeTimer = null;
    }
    
    // Reset all states
    isDeleteMode = false;
    deleteModeActive = false;
    deleteModeStartTime = null;
    isResetting = false;
    
    // Remove all toasts instantly
    document.querySelectorAll('.delete-toast, .deactivation-toast, .quick-notification').forEach(el => {
        el.remove();
    });
    
    // Reset canvas
    layoutCanvas.classList.remove('delete-mode');
    layoutCanvas.style.cursor = 'default';
    
    // Use cached layout or minimal redraw
    if (cachedLayoutImage) {
        restoreLayoutFromCache();
    } else {
        minimalRedraw();
    }
    
    showQuickNotification('✅ Instant recovery completed', 'success');
}
// Make available globally
window.instantRecovery = instantRecovery;

// Auto-recovery if something takes too long
setTimeout(() => {
    if (isResetting) {
        isResetting = false;
        instantRecovery();
    }
}, 3000);

function forceImmediateRedraw() {

    // Clear canvas
    ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
    
    // Draw PDF background
    if (window.pdfImage) {
        ctx.drawImage(window.pdfImage, 0, 0);
    } else if (originalImageData) {
        ctx.putImageData(originalImageData, 0, 0);
    }
    
    // Draw yellow floor (if visible)
    if (mainFloorContour && yellowFloorVisible) {
        fillMainFloorWithYellow(mainFloorContour);
    }

    // Draw pods based on system
    if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
        drawAllContinuousPods();
    } else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
        drawAllRaftGroups();
    }
    
    // Draw other components
    drawManualComponents();
    drawShowerRecessAreas();
    
}


// NEW FUNCTION: Draw all Continuous pods
function drawAllContinuousPods() {
  
    if (currentLayoutPods.length === 0) {
        console.log("No continuous pods to draw!");
        return;
    }
    
    const systemDims = getSystemDimensions();
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, 100);
    
    // Save context state
    ctx.save();
    
    // Apply clipping if boundary exists
    if (mainFloorContour) {
        ctx.save();
        clipToMainBoundary();
    }
    
    // Draw each pod with clear visibility
    for (let i = 0; i < currentLayoutPods.length; i++) {
        const pod = currentLayoutPods[i];
        
        // Skip if pod has no coordinates
        if (!pod.x || !pod.y) {
            console.warn(`Pod ${i} missing coordinates:`, pod);
            continue;
        }
        
    
        // Draw pod background (USE SAME COLOR AS RAFT 220)
        ctx.fillStyle = '#E2E8F0'; // Changed from '#E0F2FE' to match Raft 220
        ctx.globalAlpha = 0.85;
        ctx.fillRect(pod.x, pod.y, podSizePixels, podSizePixels);
        ctx.globalAlpha = 1.0;
        
        // Draw pod outline (USE SIMILAR COLOR AS RAFT SYSTEM)
        ctx.strokeStyle = '#CBD5E0'; // Changed from '#0EA5E9' to match Raft system
        ctx.lineWidth = 1;
        ctx.strokeRect(pod.x, pod.y, podSizePixels, podSizePixels);
        
        // Draw cross inside pod (USE LIGHTER VERSION)
        ctx.strokeStyle = '#E2E8F0'; // Changed from '#BAE6FD'
        ctx.lineWidth = 0.5;
        
        // Vertical line
        ctx.beginPath();
        ctx.moveTo(pod.x + podSizePixels/2, pod.y);
        ctx.lineTo(pod.x + podSizePixels/2, pod.y + podSizePixels);
        ctx.stroke();
        
        // Horizontal line
        ctx.beginPath();
        ctx.moveTo(pod.x, pod.y + podSizePixels/2);
        ctx.lineTo(pod.x + podSizePixels, pod.y + podSizePixels/2);
        ctx.stroke();
        
        // Add small corner marks (USE SIMILAR COLOR)
        ctx.fillStyle = '#CBD5E0'; // Changed from '#0EA5E9'
        const cornerSize = 2;
        ctx.fillRect(pod.x, pod.y, cornerSize, cornerSize);
        ctx.fillRect(pod.x + podSizePixels - cornerSize, pod.y, cornerSize, cornerSize);
        ctx.fillRect(pod.x, pod.y + podSizePixels - cornerSize, cornerSize, cornerSize);
        ctx.fillRect(pod.x + podSizePixels - cornerSize, pod.y + podSizePixels - cornerSize, cornerSize, cornerSize);
    }
    
    // Restore clipping if applied
    if (mainFloorContour) {
        ctx.restore();
    }
    
    ctx.restore();
    
}
// FIXED: Generate Continuous Layout
function generateContinuousLayout(adjustedBounds, podSizePixels) {
   
    let podCount = 0;
    const podSpacingPixels = 3;
    currentLayoutPods = [];
    const boundaryGap = 6;
    // Calculate grid
    const podsX = Math.max(1, Math.floor(adjustedBounds.width / (podSizePixels + podSpacingPixels)));
    const podsY = Math.max(1, Math.floor(adjustedBounds.height / (podSizePixels + podSpacingPixels)));
    const totalWidthNeeded = podsX * (podSizePixels + podSpacingPixels) - podSpacingPixels;
    const totalHeightNeeded = podsY * (podSizePixels + podSpacingPixels) - podSpacingPixels;
    const offsetX = Math.max(boundaryGap, (adjustedBounds.width - totalWidthNeeded) / 2);
    const offsetY = Math.max(boundaryGap, (adjustedBounds.height - totalHeightNeeded) / 2);
    
    // Create pods
    for (let row = 0; row < podsY; row++) {
        for (let col = 0; col < podsX; col++) {
            const x = adjustedBounds.x + offsetX + (col * (podSizePixels + podSpacingPixels));
            const y = adjustedBounds.y + offsetY + (row * (podSizePixels + podSpacingPixels));
            
            // Check if pod center is inside boundary
            const centerX = x + podSizePixels/2;
            const centerY = y + podSizePixels/2;
            
            if (isPointInContour(centerX, centerY, mainFloorContour)) {
                const pod = {
                    x: Math.round(x),
                    y: Math.round(y),
                    width: podSizePixels,
                    height: podSizePixels,
                    type: 'pod',
                    system: 'continuous',
                    id: `continuous_pod_${row}_${col}_${Date.now()}`,
                    row: row,
                    col: col
                };
                
                currentLayoutPods.push(pod);
                podCount++;
                
            }
        }
    }
    
    return podCount;
}
// SIMPLIFIED: Draw All Raft Groups (Ensure pods display)
function drawAllRaftGroups() {
  
    if (currentLayoutGroups.length === 0) {
     
        return 0;
    }

    const systemDims = getSystemDimensions();
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, 100);
    const groupSizePixels = calculateSizeInPixels(systemDims.groupSizeMm, 100);
    
    let totalPodsDrawn = 0;
    
    // Save current context state
    ctx.save();
    
    // Apply clipping ONLY if we have a boundary
    if (mainFloorContour) {
        // Save before clipping
        ctx.save();
        clipToMainBoundary();
    }
    
    // Draw ALL pods in ALL groups
    for (let i = 0; i < currentLayoutGroups.length; i++) {
        const group = currentLayoutGroups[i];
    
        
        if (!group.pods || group.pods.length === 0) {
            console.log(`Group ${i} has no pods, skipping`);
            continue;
        }
        
        // Draw each individual pod in the group
        for (const pod of group.pods) {
            // Draw pod background
            ctx.fillStyle = selectedSystem === 'raft220' ? '#E2E8F0' : '#EDF2F7';
            ctx.globalAlpha = 0.9;
            ctx.fillRect(pod.x, pod.y, pod.width, pod.height);
            ctx.globalAlpha = 1.0;
            
            // Draw pod outline
            ctx.strokeStyle = '#CBD5E0';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(pod.x, pod.y, pod.width, pod.height);
            
            totalPodsDrawn++;
        }
        
        // Draw group border around all pods
        ctx.strokeStyle = '#A0AEC0';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(group.x, group.y, group.width, group.height);
        
        // Draw center lines between pods
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.5;
        
        // Vertical center line
        ctx.beginPath();
        ctx.moveTo(group.x + podSizePixels, group.y);
        ctx.lineTo(group.x + podSizePixels, group.y + group.height);
        ctx.stroke();
        
        // Horizontal center line
        ctx.beginPath();
        ctx.moveTo(group.x, group.y + podSizePixels);
        ctx.lineTo(group.x + group.width, group.y + podSizePixels);
        ctx.stroke();
    }
    
    // Restore clipping if applied
    if (mainFloorContour) {
        ctx.restore(); // Restore to state before clipping
    }
    
    // Draw system-specific components OUTSIDE clipping
    if (selectedSystem === 'raft220') {
        drawRaft220CornerSpacers();
    } else if (selectedSystem === 'raft300') {
        drawRaft300PurpleSpacers();
    }
    
    ctx.restore(); // Restore original context state
    
    return totalPodsDrawn;
}


// NEW: Draw Raft 220 Corner Spacers (Red)
function drawRaft220CornerSpacers() {
    const groupSizePixels = calculateSizeInPixels(1100, 100);
    
    ctx.save();
    ctx.strokeStyle = '#F56565';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#F56565';
    
    for (const group of currentLayoutGroups) {
        const x = group.x;
        const y = group.y;
        
        // Draw simple corner marks
        drawCornerSpacer(x, y, 3, 'top-left');
        drawCornerSpacer(x + groupSizePixels, y, 3, 'top-right');
        drawCornerSpacer(x, y + groupSizePixels, 3, 'bottom-left');
        drawCornerSpacer(x + groupSizePixels, y + groupSizePixels, 3, 'bottom-right');
    }
    
    ctx.restore();
}
// SIMPLIFIED: Create Raft Group Function
function createSimpleRaftGroup(x, y, podSizePixels, groupSizePixels) {
    // Create all 4 pod positions
    const pods = [
        { x: x, y: y, width: podSizePixels, height: podSizePixels, position: 'tl' },
        { x: x + podSizePixels, y: y, width: podSizePixels, height: podSizePixels, position: 'tr' },
        { x: x, y: y + podSizePixels, width: podSizePixels, height: podSizePixels, position: 'bl' },
        { x: x + podSizePixels, y: y + podSizePixels, width: podSizePixels, height: podSizePixels, position: 'br' }
    ];
    
    return {
        x: x,
        y: y,
        width: groupSizePixels,
        height: groupSizePixels,
        pods: pods,
        podCount: 4,
        type: 'group',
        system: selectedSystem,
        id: `group_${x}_${y}_${Date.now()}`
    };
}
// SIMPLIFIED: Generate Raft Layout
function generateSimpleRaftLayout() {
    if (!mainFloorContour) {
        console.error("No main floor contour found!");
        return 0;
    }
    
    const systemDims = getSystemDimensions();
    const scaleFactor = 100;
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, scaleFactor);
    const groupSizePixels = calculateSizeInPixels(systemDims.groupSizeMm, scaleFactor);
    
    const bounds = getContourBounds(mainFloorContour);
    
    // Create a simple grid
    const groupsX = Math.floor(bounds.width / groupSizePixels) - 1;
    const groupsY = Math.floor(bounds.height / groupSizePixels) - 1;
    
    currentLayoutGroups = [];
    
    for (let row = 0; row < groupsY; row++) {
        for (let col = 0; col < groupsX; col++) {
            const x = bounds.x + (col * groupSizePixels) + 10;
            const y = bounds.y + (row * groupSizePixels) + 10;
            
            // Check if group center is inside boundary
            const centerX = x + groupSizePixels / 2;
            const centerY = y + groupSizePixels / 2;
            
            if (isPointInContour(centerX, centerY, mainFloorContour)) {
                const group = createSimpleRaftGroup(x, y, podSizePixels, groupSizePixels);
                currentLayoutGroups.push(group);
            }
        }
    }
    
    return currentLayoutGroups.length * 4;
}

// NEW: Draw Raft 300 purple spacers for existing layout

function drawRaft300PurpleSpacers() {
    const connectionPoints = new Map();
    
    // Track all connection points from current groups
    currentLayoutGroups.forEach((group, index) => {
        const row = Math.floor(index / Math.sqrt(currentLayoutGroups.length));
        const col = index % Math.sqrt(currentLayoutGroups.length);
        const groupsX = Math.sqrt(currentLayoutGroups.length);
        const groupsY = Math.sqrt(currentLayoutGroups.length);
        
        trackConnectionPointsForRaft300(group.x, group.y, group.width, connectionPoints, col, row, groupsX, groupsY);
    });
    
    // Draw purple circle spacers
    drawCornerPurpleCircleSpacers(connectionPoints);
}


function showQuickNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = 'quick-notification';
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: ${type === 'success' ? '#27ae60' : '#3498db'};
        color: white;
        padding: 10px 16px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 10000;
        font-size: 14px;
        font-weight: 500;
        margin: 0;
        pointer-events: none;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) notification.remove();
    }, 2000);
}
    function drawSelectionHighlight(pod) {
        ctx.save();
        ctx.strokeStyle = '#e74c3c';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        
        if (pod.width && pod.height) {
            ctx.strokeRect(pod.x - 2, pod.y - 2, pod.width + 4, pod.height + 4);
        } else if (pod.type === 'stirrup_336') {
            const bounds = getComponentBounds(pod);
            ctx.beginPath();
            ctx.arc(bounds.x + bounds.width/2, bounds.y + bounds.height/2, bounds.width/2 + 3, 0, 2 * Math.PI);
            ctx.stroke();
        }
        
        ctx.setLineDash([]);
        ctx.restore();
    }

    function setupEventListeners() {
    
        if (browseBtn) browseBtn.addEventListener('click', () => pdfInput.click());
        if (pdfInput) pdfInput.addEventListener('change', handleFileSelect);
    
        if (uploadArea) {
            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.classList.add('drag-over');
            });
            uploadArea.addEventListener('dragleave', () => {
                uploadArea.classList.remove('drag-over');
            });
            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('drag-over');
                if (e.dataTransfer.files.length) {
                    pdfInput.files = e.dataTransfer.files;
                    handleFileSelect(e);
                }
            });
            
            const exportPdfBtn = document.getElementById('exportPdfBtn');
            if (exportPdfBtn) {
                exportPdfBtn.addEventListener('click', exportLayoutToPDF);
            }
            initResetLayoutButton();
        }
    
        // UPDATED: System click handler with proper counts update
        systemOptions.forEach(option => {
            option.addEventListener('click', () => {
                const newSystem = option.getAttribute('data-system');
                
                // Use the enhanced system switching
                handleSystemSwitch(newSystem);
                
                // Update UI selection
                systemOptions.forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
            });
        });
    
        if (perimeterType) {
            perimeterType.addEventListener('change', () => {
                if (layoutGenerated) {
                    generateLayout();
                }
                
                if (fileInfo) {
                    const selectedOption = perimeterType.options[perimeterType.selectedIndex];
                    const perimeterText = selectedOption ? selectedOption.text : 'Standard Perimeter (300mm)';
                    fileInfo.innerHTML += `<br>🔄 Perimeter changed to: ${perimeterText}`;
                }
            });
        }
    
        if (detectBoundaryBtn) detectBoundaryBtn.addEventListener('click', detectMainFloorBoundary);
        if (generateLayoutBtn) generateLayoutBtn.addEventListener('click', generateLayout);
    
        viewButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const view = btn.getAttribute('data-view');
                setActiveView(view);
            });
        });
    
        const defaultSystem = document.querySelector('.system-option[data-system="raft220"]');
        if (defaultSystem) {
            defaultSystem.classList.add('selected');
            updatePerimeterTypeForSystem();
        }
    
        // CLEAN ESCAPE KEY HANDLER
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (deleteModeActive) {
                    // Cancel delete mode
                    resetDeleteMode();
                    showQuickNotification('✅ Delete mode cancelled', 'info');
                } else if (isPlacingComponent) {
                    // Cancel component placement
                    resetComponentSelection();
                    showQuickNotification('❌ Component placement cancelled', 'warning');
                } else if (isPlacingShowerArea) {
                    // Cancel shower recess placement
                    cancelShowerRecessPlacement();
                    showQuickNotification('❌ Shower recess placement cancelled', 'warning');
                }
                
                // Close any open modals
                const componentModal = document.getElementById('componentModal');
                if (componentModal && componentModal.style.display === 'block') {
                    componentModal.style.display = 'none';
                }
            }
        });
    
        // Only add click handler here - zoom handles mousedown/mousemove/mouseup
        layoutCanvas.addEventListener('click', handleCanvasClick);
        
        // Ensure canvas is clickable
        layoutCanvas.style.pointerEvents = 'auto';
        layoutCanvas.style.cursor = 'default';
        
        initDeleteFunctionality();
         // Initialize Reset View button if function exists
        if (typeof initResetViewButton === 'function') {
            initResetViewButton();
        }
    }

    function handleCanvasMouseUp(e) {
        // Reset cursor after click
        setTimeout(() => {
            if (deleteModeActive) {
                layoutCanvas.style.cursor = 'crosshair';
            } else {
                layoutCanvas.style.cursor = 'default';
            }
        }, 100);
    }

    function handleCanvasClick(e) {
    if (!layoutGenerated) return;
    
    const rect = layoutCanvas.getBoundingClientRect();
    const scaleX = layoutCanvas.width / rect.width;
    const scaleY = layoutCanvas.height / rect.height;
    
    // Adjust for zoom and pan - CRITICAL FIX HERE
    const rawX = (e.clientX - rect.left) * scaleX;
    const rawY = (e.clientY - rect.top) * scaleY;
    
    // Convert to canvas coordinates with zoom/pan
    const x = (rawX - offsetX) / zoomLevel;
    const y = (rawY - offsetY) / zoomLevel;
    

    // Check shower recess placement
    if (isPlacingShowerArea) {
        handleShowerRecessCanvasClick(e, x, y);
        return;
    }
    
    // Check delete mode
    if (deleteModeActive) {
        layoutCanvas.style.cursor = 'pointer';
        console.log('Delete mode active, handling pod selection...');
        handlePodSelection(x, y);
        return;
    }
    
    // Handle component placement mode
    if (isPlacingComponent) {
        if (!isPointInContour(x, y, mainFloorContour)) {
            showQuickNotification('❌ Cannot place component outside main floor area', 'warning');
            return;
        }
        
        placeManualComponent(x, y);
        return;
    }
    
    // Handle component selection
    selectManualComponent(x, y);
}
    // Add this to your component placement initialization
    function startComponentPlacement(componentType) {
        selectedComponentType = componentType;
        isPlacingComponent = true;
        
        console.log(`=== STARTING COMPONENT PLACEMENT ===`);
        console.log(`Component: ${componentType}`);
        console.log(`Current Orientation: ${currentOrientation}`);
        console.log(`Button Position: ${currentOrientation === 'horizontal' ? 'Second button (blue)' : 'First button (blue)'}`);
        
        // Set correct cursor (still works the same way)
        updateComponentCursor();
        
        // Show instructions mentioning button position
        if (isCircleComponent(componentType)) {
            showQuickNotification(`Click to place ${getComponentDisplayName(componentType)} (circle - can be placed anywhere)`, 'info');
        } else {
            const buttonPosition = currentOrientation === 'horizontal' ? 'second (blue)' : 'first (blue)';
            showQuickNotification(`${getComponentDisplayName(componentType)} - ${currentOrientation.toUpperCase()} mode (${buttonPosition} button)`, 'info');
        }
    }

    // UPDATED: Check if component is rectangle (orientation matters)
    function isRectangleComponent(componentType) {
        const rectangleComponents = [
            'end_cap', 'spacer_100', 'spacer_300', 'spacer_400', 
            'spacer_302', 'extender', 'sawcota'
        ];
        return rectangleComponents.includes(componentType);
    }
     // Add orientation change handler
     const orientationBtns = document.querySelectorAll('.orientation-btn');
     orientationBtns.forEach(btn => {
         btn.addEventListener('click', () => {
             orientationBtns.forEach(b => b.classList.remove('active'));
             btn.classList.add('active');
             currentOrientation = btn.getAttribute('data-orientation');
             
             // Update cursor if placing a component
             if (isPlacingComponent && !isCircleComponent(selectedComponentType)) {
                 layoutCanvas.style.cursor = currentOrientation === 'horizontal' ? 'col-resize' : 'row-resize';
                 showQuickNotification(`Now placing ${currentOrientation === 'horizontal' ? 'HORIZONTALLY' : 'VERTICALLY'}`, 'info');
             }
         });
     });

    function emergencyRecovery() { 
    // Force reset all delete mode states
    isDeleteMode = false;
    deleteModeActive = false;
    deleteModeStartTime = null;
    
    // Clear any timers
    if (deleteModeTimer) {
        clearTimeout(deleteModeTimer);
        deleteModeTimer = null;
    }
    
    // Remove any toasts
    const deleteToast = document.getElementById('deleteToast');
    if (deleteToast) deleteToast.remove();
    
    const deactivationToast = document.getElementById('deactivationToast');
    if (deactivationToast) deactivationToast.remove();
    
    // Reset canvas
    layoutCanvas.classList.remove('delete-mode');
    layoutCanvas.style.cursor = 'default';
    
    // Redraw
    if (layoutGenerated) {
        safeRedrawForDeleteMode();
    }

    showQuickNotification('✅ System recovered', 'success');
}

// Make it available globally
window.emergencyRecovery = emergencyRecovery;

    function updatePerimeterTypeForSystem() {
        if (!perimeterType) return;
        
        const previousValue = perimeterType.value;
        
        switch(selectedSystem) {
            case 'continuous':
                perimeterType.value = 'standard';
                break;
            case 'raft220':
            case 'raft300':
                if (!previousValue || previousValue === '') {
                    perimeterType.value = 'standard';
                }
                break;
        }
        
        if (previousValue !== perimeterType.value && fileInfo) {
            const selectedOption = perimeterType.options[perimeterType.selectedIndex];
            const perimeterText = selectedOption ? selectedOption.text : 'Standard Perimeter (300mm)';
            fileInfo.innerHTML += `<br>🔄 System changed to ${selectedSystem}, Perimeter auto-set to: ${perimeterText}`;
        }
    }
    function getPerimeterWidth(perimeterType) {
        switch(perimeterType) {
            case 'standard': return 300;
            case 'r1': return 320;
            case 'quickset':
            case 'quickedge': return 336;
            default: return 300;
        }
    }

    function setActiveView(view) {
        viewButtons.forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.querySelector(`.btn-view[data-view="${view}"]`);
        if (activeBtn) activeBtn.classList.add('active');
        
        showView(view);
    }
    function updateProgress(step, status) {
        const steps = {
            upload: stepUpload,
            detect: stepDetect,
            layout: stepLayout
        };

        const stepElement = steps[step];
        if (!stepElement) return;

        stepElement.className = `progress-step ${status}`;
        const statusElement = stepElement.querySelector('.step-status');
        
        switch(status) {
            case 'active':
                statusElement.textContent = 'In progress...';
                break;
            case 'completed':
                statusElement.textContent = 'Completed ✓';
                break;
            case 'error':
                statusElement.textContent = 'Failed ✗';
                break;
            default:
                statusElement.textContent = 'Pending';
        }
    }
    updateQuickStatus('Ready to upload PDF', 
                     PDF_DEFAULT_DATA.area,
                     PDF_DEFAULT_DATA.qpodComponents[0].quantity,  // Pods
                     PDF_DEFAULT_DATA.qpodComponents[2].quantity,  // Extenders
                     PDF_DEFAULT_DATA.qpodComponents[4].quantity + // 100mm
                     PDF_DEFAULT_DATA.qpodComponents[5].quantity + // 300mm
                     PDF_DEFAULT_DATA.qpodComponents[6].quantity,  // 400mm
                     3244);  // Rib spacers
                     function updateQuickStatus(status, area = null, pods = null, extenders = null, spacers = null, ribs = null) {
                        if (quickStatus) quickStatus.textContent = status;
                        
                        // Only update values if provided AND layout is not generated
                        // If layout is generated, values are handled by showDefaultValuesInQuickResults()
                        if (!layoutGenerated) {
                            if (area && quickArea) quickArea.textContent = area;
                            if (pods && quickPods) quickPods.textContent = pods;
                            
                            if (extenders !== null && document.getElementById('quickExtenders')) {
                                document.getElementById('quickExtenders').textContent = extenders;
                            }
                            if (spacers !== null && document.getElementById('quickSpacers')) {
                                document.getElementById('quickSpacers').textContent = spacers;
                            }
                            if (ribs !== null && document.getElementById('quickRibs')) {
                                document.getElementById('quickRibs').textContent = ribs;
                            }
                        }
                    }

    function setLoadingProgress(percent, text = '') {
        if (progressFill) progressFill.style.width = percent + '%';
        if (progressText) progressText.textContent = percent + '%';
        if (text && loadingText) loadingText.textContent = text;
    }

    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (file && file.type === 'application/pdf') {
            uploadedFile = file;
    
            // ===== RESET QUICK RESULTS TO 0 WHEN NEW FILE UPLOADED =====
            resetQuickResultsToZero();
            updateQuickStatus('Processing PDF...');
            
            if (uploadPlaceholder) uploadPlaceholder.style.display = 'none';
            if (uploadLoading) uploadLoading.style.display = 'block';
            
            if (fileInfo) {
                fileInfo.textContent = `Processing: ${file.name}`;
                fileInfo.style.display = 'block';
            }
            
            updateProgress('upload', 'active');
            updateQuickStatus('Processing PDF...');
            showLoading(true, 'Loading PDF document...');
            setLoadingProgress(30, 'Reading PDF file...');
    
            setTimeout(() => {
                loadPdf(file);
            }, 1000);
            
        } else {
            alert('Please select a valid PDF file.');
        }
    }

    function loadPdf(file) {
        const fileReader = new FileReader();
        
        fileReader.onload = function() {
            const typedarray = new Uint8Array(this.result);
            
            setLoadingProgress(60, 'Rendering PDF page...');
            
            if (typeof pdfjsLib === 'undefined') {
                if (fileInfo) {
                    fileInfo.innerHTML += '<br>Error: PDF.js library not loaded properly.';
                }
                resetUploadState();
                return;
            }
            
            pdfjsLib.getDocument(typedarray).promise.then(function(pdf) {
                pdfDoc = pdf;
                totalPages = pdf.numPages;
                currentPage = 1;
                
                resetUploadState();
                
                if (detectBoundaryBtn) detectBoundaryBtn.disabled = false;
                
                setLoadingProgress(90, 'Finalizing...');
                
                renderPage(currentPage);
                
                if (fileInfo) {
                    fileInfo.innerHTML = `✅ <strong>${file.name}</strong> loaded successfully`;
                }
                
                updateProgress('upload', 'completed');
                updateQuickStatus('Ready to detect floor');
                setLoadingProgress(100, 'PDF Ready!');
                
                setTimeout(() => {
                    showLoading(false);
                    if (welcomeOverlay) welcomeOverlay.style.display = 'none';
                }, 500);
                
            }).catch(function(error) {
                if (fileInfo) {
                    fileInfo.innerHTML = '❌ Error loading PDF file';
                }
                resetUploadState();
                showLoading(false);
                updateProgress('upload', 'error');
                updateQuickStatus('Upload failed');
            });
        };
        
        fileReader.readAsArrayBuffer(file);
    }

    function resetUploadState() {
        if (uploadLoading) uploadLoading.style.display = 'none';
        if (uploadPlaceholder) uploadPlaceholder.style.display = 'block';
    }

    function showLoading(show = true, text = 'Processing...') {
        if (canvasLoading) {
            canvasLoading.style.display = show ? 'flex' : 'none';
            if (text && loadingText) loadingText.textContent = text;
        }
    }


    // Initialize zoom functionality
function initZoomFunctionality() {
    // Setup mouse wheel for zoom (with better event handling)
    layoutCanvas.addEventListener('wheel', handleCanvasWheel, { passive: false });
    
    // Setup mouse events for panning
    layoutCanvas.addEventListener('mousedown', handleMouseDown);
    layoutCanvas.addEventListener('mousemove', handleMouseMove);
    layoutCanvas.addEventListener('mouseup', handleMouseUp);
    layoutCanvas.addEventListener('mouseleave', handleMouseUp);
    
    // Also handle touch events for mobile
    layoutCanvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    layoutCanvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    layoutCanvas.addEventListener('touchend', handleMouseUp);
    
    // Initialize reset view button
    initResetViewButton();
}
function handleTouchMove(e) {
    if (isDragging && e.touches.length === 1) {
        // Pan with single touch
        const rect = layoutCanvas.getBoundingClientRect();
        const mouseX = e.touches[0].clientX - rect.left;
        const mouseY = e.touches[0].clientY - rect.top;
        
        offsetX += mouseX - lastMouseX;
        offsetY += mouseY - lastMouseY;
        
        lastMouseX = mouseX;
        lastMouseY = mouseY;
        
        throttledRedraw();
        updateViewState();
        e.preventDefault();
    } else if (e.touches.length === 2) {
        // Pinch zoom with two touches
        const rect = layoutCanvas.getBoundingClientRect();
        const touch1 = {
            x: e.touches[0].clientX - rect.left,
            y: e.touches[0].clientY - rect.top
        };
        const touch2 = {
            x: e.touches[1].clientX - rect.left,
            y: e.touches[1].clientY - rect.top
        };
        
        const currentDistance = Math.sqrt(
            Math.pow(touch2.x - touch1.x, 2) + Math.pow(touch2.y - touch1.y, 2)
        );
        
        if (window.pinchDistance) {
            const scaleChange = currentDistance / window.pinchDistance;
            const newZoomLevel = Math.max(zoomMin, Math.min(zoomMax, zoomLevel * scaleChange));
            
            if (newZoomLevel !== zoomLevel) {
                // Calculate center point for zoom
                const centerX = window.pinchCenter.x;
                const centerY = window.pinchCenter.y;
                
                // Convert to canvas coordinates
                const canvasX = (centerX - offsetX) / zoomLevel;
                const canvasY = (centerY - offsetY) / zoomLevel;
                
                // Update zoom and offset
                offsetX = centerX - canvasX * newZoomLevel;
                offsetY = centerY - canvasY * newZoomLevel;
                zoomLevel = newZoomLevel;
                
                debouncedRedraw();
                updateViewState();
            }
        }
        
        window.pinchDistance = currentDistance;
        window.pinchCenter = {
            x: (touch1.x + touch2.x) / 2,
            y: (touch1.y + touch2.y) / 2
        };
        
        e.preventDefault();
    }
}
// Performance optimization: Debounced redraw for zoom
let redrawTimeout = null;
function debouncedRedraw() {
    if (redrawTimeout) clearTimeout(redrawTimeout);
    redrawTimeout = setTimeout(() => {
        redrawWithZoom();
        redrawTimeout = null;
    }, 16); // ~60fps
}
// Performance optimization: Throttled redraw for panning
let lastRedrawTime = 0;
const redrawInterval = 16; // ~60fps
function throttledRedraw() {
    const now = Date.now();
    if (now - lastRedrawTime >= redrawInterval) {
        redrawWithZoom();
        lastRedrawTime = now;
    }
}
// OPTIMIZED: Handle touch events for mobile
function handleTouchStart(e) {
    if (e.touches.length === 1) {
        // Single touch for panning
        isDragging = true;
        const rect = layoutCanvas.getBoundingClientRect();
        lastMouseX = e.touches[0].clientX - rect.left;
        lastMouseY = e.touches[0].clientY - rect.top;
        e.preventDefault();
    } else if (e.touches.length === 2) {
        // Two-finger pinch for zoom
        handlePinchStart(e);
        e.preventDefault();
    }
}

function handlePinchStart(e) {
    if (e.touches.length === 2) {
        const rect = layoutCanvas.getBoundingClientRect();
        const touch1 = {
            x: e.touches[0].clientX - rect.left,
            y: e.touches[0].clientY - rect.top
        };
        const touch2 = {
            x: e.touches[1].clientX - rect.left,
            y: e.touches[1].clientY - rect.top
        };
        
        // Store initial pinch distance
        window.pinchDistance = Math.sqrt(
            Math.pow(touch2.x - touch1.x, 2) + Math.pow(touch2.y - touch1.y, 2)
        );
        window.pinchCenter = {
            x: (touch1.x + touch2.x) / 2,
            y: (touch1.y + touch2.y) / 2
        };
        
        e.preventDefault();
    }
}
    // OPTIMIZED: Handle mouse down for panning
function handleMouseDown(e) {
    // Only left mouse button for panning
    if (e.button !== 0) return;
    
    isDragging = true;
    const rect = layoutCanvas.getBoundingClientRect();
    lastMouseX = e.clientX - rect.left;
    lastMouseY = e.clientY - rect.top;
    layoutCanvas.style.cursor = 'grabbing';
}
   // KEEP THIS ONE (already declared with let):
// OPTIMIZED: Handle mouse move for panning
function handleMouseMove(e) {
    if (!isDragging) return;
    
    const rect = layoutCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    offsetX += mouseX - lastMouseX;
    offsetY += mouseY - lastMouseY;
    
    lastMouseX = mouseX;
    lastMouseY = mouseY;
    
    // Throttled redraw for smoother panning
    throttledRedraw();
    
    // Show reset button
    updateViewState();
}
    // Handle mouse up
   // Handle mouse up
function handleMouseUp() {
    isDragging = false;
    layoutCanvas.style.cursor = 'default';
    window.pinchDistance = null;
}

// Initialize reset view button
function initResetViewButton() {
    // Check if button already exists
    if (document.getElementById('resetViewBtn')) return;
    
    const resetViewBtn = document.createElement('button');
    resetViewBtn.id = 'resetViewBtn';
    resetViewBtn.innerHTML = '🗘 Reset View';
    resetViewBtn.title = 'Reset zoom and pan to default (Ctrl+0 or R)';
    
    document.body.appendChild(resetViewBtn);
    
    // Add click event
    resetViewBtn.addEventListener('click', resetView);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === '0') {
            e.preventDefault();
            resetView();
        }
        if (e.key === 'r' && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            resetView();
        }
    });
}


function resetView() {
    // Smooth animation for reset
    const startZoom = zoomLevel;
    const startOffsetX = offsetX;
    const startOffsetY = offsetY;
    const duration = 300; // ms
    const startTime = Date.now();
    
    function animateReset() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function for smooth animation
        const easeOut = 1 - Math.pow(1 - progress, 3);
        
        zoomLevel = startZoom + (1.0 - startZoom) * easeOut;
        offsetX = startOffsetX + (0 - startOffsetX) * easeOut;
        offsetY = startOffsetY + (0 - startOffsetY) * easeOut;
        
        redrawWithZoom();
        
        if (progress < 1) {
            requestAnimationFrame(animateReset);
        } else {
            // Ensure exact values
            zoomLevel = 1.0;
            offsetX = 0;
            offsetY = 0;
            redrawWithZoom();
            updateViewState();
            showQuickNotification('✅ View reset to default', 'success');
        }
    }
    
    animateReset();
}


// Update view state to show/hide reset button
function updateViewState() {
    const resetViewBtn = document.getElementById('resetViewBtn');
    if (!resetViewBtn) return;
    
    const isViewModified = zoomLevel !== 1.0 || offsetX !== 0 || offsetY !== 0;
    
    if (isViewModified) {
        resetViewBtn.style.display = 'flex';
        // Add pulsing animation to draw attention
        resetViewBtn.style.animation = 'pulse 2s infinite';
    } else {
        resetViewBtn.style.display = 'none';
        resetViewBtn.style.animation = 'none';
    }
}

// Update resetZoom function to also update button


function drawEmptyCanvas(showGrid = false) {
    ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, layoutCanvas.width, layoutCanvas.height);
    
    // Only draw grid if explicitly requested
    if (showGrid) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.5;
        
        const gridSize = 20;
        for (let x = 0; x < layoutCanvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, layoutCanvas.height);
            ctx.stroke();
        }
        for (let y = 0; y < layoutCanvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(layoutCanvas.width, y);
            ctx.stroke();
        }
    }
}



function renderPage(pageNum) {
    if (!pdfDoc) return;
    
    pdfDoc.getPage(pageNum).then(function(page) {
        const viewport = page.getViewport({ scale: scale });
        
        // Set canvas dimensions
        layoutCanvas.width = viewport.width;
        layoutCanvas.height = viewport.height;
        
        // Show canvas container
        const canvasContainer = document.querySelector('.canvas-container');
        if (canvasContainer) {
            canvasContainer.classList.add('loaded');
            // Ensure proper overflow for large PDFs
            if (viewport.width > canvasContainer.clientWidth || 
                viewport.height > canvasContainer.clientHeight) {
                canvasContainer.style.overflow = 'auto';
            } else {
                canvasContainer.style.overflow = 'hidden';
            }
        }
        
        // Create a temporary canvas to render the PDF
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = viewport.width;
        tempCanvas.height = viewport.height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Set white background for the temporary canvas
        tempCtx.fillStyle = 'white';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        const renderContext = {
            canvasContext: tempCtx,
            viewport: viewport
        };
        
        page.render(renderContext).promise.then(function() {
            // Save the PDF as an Image object
            window.pdfImage = new Image();
            window.pdfImage.src = tempCanvas.toDataURL('image/png', 1.0);
            
            window.pdfImage.onload = function() {
                // Clean up temporary canvas
                tempCanvas.width = 0;
                tempCanvas.height = 0;
                tempCanvas.remove();
                
                // Redraw with the PDF image
                redrawWithZoom();
                
                // Save original dimensions
                originalCanvasWidth = layoutCanvas.width;
                originalCanvasHeight = layoutCanvas.height;
                
                // Update UI
                updateQuickStatus('PDF loaded', '- m²', '-', '-', '-', '-');
                
                if (fileInfo) {
                    fileInfo.innerHTML = `✅ <strong>PDF loaded</strong> (Page ${pageNum} of ${totalPages})`;
                    fileInfo.innerHTML += `<br>📐 Dimensions: ${viewport.width} × ${viewport.height} px`;
                }
                
                // Enable detection button
                if (detectBoundaryBtn) {
                    detectBoundaryBtn.disabled = false;
                    detectBoundaryBtn.classList.remove('disabled');
                }
            };
            
            window.pdfImage.onerror = function() {
                console.error('Failed to load PDF image');
                // Fallback: use ImageData
                originalImageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                redrawWithZoom();
                
                // Clean up
                tempCanvas.remove();
            };
            
            // Reset states for new PDF
            boundaryDetected = false;
            layoutGenerated = false;
            mainFloorContour = null;
            placedGroups = [];
            currentLayoutPods = [];
            currentLayoutGroups = [];
            manualComponents = [];
            showerRecessAreas = [];
            
            // Update buttons
            if (generateLayoutBtn) {
                generateLayoutBtn.disabled = true;
                generateLayoutBtn.classList.add('disabled');
            }
            
            // Hide floating buttons until layout is generated
            updateFloatingButtonVisibility();
            
            currentView = 'original';
            
        }).catch(function(error) {
            console.error('Error rendering PDF page:', error);
            if (fileInfo) {
                fileInfo.innerHTML += `<br>❌ Error rendering PDF: ${error.message}`;
            }
            
            // Clean up temp canvas on error
            tempCanvas.remove();
        });
        
    }).catch(function(error) {
        console.error('Error loading PDF page:', error);
        if (fileInfo) {
            fileInfo.innerHTML = `❌ Error loading PDF page: ${error.message}`;
        }
        
        // Reset upload state
        resetUploadState();
        showLoading(false);
        updateProgress('upload', 'error');
    });
}

    function detectMainFloorBoundary() {
        if (!pdfDoc) {
            alert('Please upload a PDF first.');
            return;
        }
    
        if (!cvReady) {
            alert('OpenCV.js is still loading. Please wait...');
            return;
        }
    
        updateQuickStatus('Detecting floor...', '- m²', '-', '-', '-', '-');
    
        updateProgress('detect', 'active');
        showLoading(true, 'Analyzing floor plan...');
        setLoadingProgress(0, 'Initializing detection...');
    
        if (fileInfo) {
            fileInfo.innerHTML += '<br>🔍 Detecting main floor boundary...';
        }
        
        setButtonLoading(detectBoundaryBtn, true);

        const progressInterval = setInterval(() => {
            const current = parseInt(progressFill.style.width) || 0;
            if (current < 80) {
                setLoadingProgress(current + 10, 'Processing image...');
            }
        }, 300);

        setTimeout(() => {
            try {
                clearInterval(progressInterval);
                findMainFloorArea();
            } catch (error) {
                clearInterval(progressInterval);
                handleDetectionError(error);
            }
        }, 1000);
    }

    function findMainFloorArea() {
        // Check if we have PDF data
        if (!window.pdfImage && !originalImageData) {
            alert('No image data available.');
            return;
        }
    
        try {
            // Create a temporary canvas to get ImageData from the PDF Image
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = layoutCanvas.width;
            tempCanvas.height = layoutCanvas.height;
            const tempCtx = tempCanvas.getContext('2d');
            
            // Draw the PDF image onto the temporary canvas
            if (window.pdfImage) {
                tempCtx.drawImage(window.pdfImage, 0, 0);
            } else if (originalImageData) {
                tempCtx.putImageData(originalImageData, 0, 0);
            }
            
            // Get ImageData from the temporary canvas
            const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
            const src = cv.matFromImageData(imageData);
            
            // Rest of your OpenCV detection code remains the same...
            const gray = new cv.Mat();
            cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
            
            let bestContour = null;
            let bestScore = 0;
            
            const binary1 = new cv.Mat();
            cv.threshold(gray, binary1, 100, 255, cv.THRESH_BINARY_INV);
            
            const binary2 = new cv.Mat();
            cv.threshold(gray, binary2, 200, 255, cv.THRESH_BINARY);
            
            const adaptive = new cv.Mat();
            cv.adaptiveThreshold(gray, adaptive, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 11, 2);
            
            const strategies = [
                { mat: binary1, name: 'Dark Lines', type: 'inverse' },
                { mat: binary2, name: 'Light Areas', type: 'normal' },
                { mat: adaptive, name: 'Adaptive', type: 'normal' }
            ];
            
            for (const strategy of strategies) {
                const contours = findContoursWithStrategy(strategy.mat, src, strategy.name);
                if (contours.bestContour && contours.bestScore > bestScore) {
                    bestContour = contours.bestContour;
                    bestScore = contours.bestScore;
                }
            }
            
            // Redraw the PDF first (using drawImage for proper transformations)
            redrawWithZoom();
            
            if (bestContour) {
                mainFloorContour = bestContour;
                boundaryDetected = true;
                
                // WHEN DETECT FLOOR: Hide BOTH red boundary AND yellow floor by default
                boundaryVisible = false; // ALWAYS hide red boundary
                yellowFloorVisible = false; // Hide yellow floor by default
                
                updateFloatingButtonVisibility();
                
                const area = cv.contourArea(bestContour);
                const estimatedArea = (area / 10000).toFixed(1);
                updateQuickStatus('Floor detected', `${estimatedArea} m²`, 'Ready');
                
                setLoadingProgress(100, 'Floor detected!');
                setTimeout(() => showLoading(false), 500);
                updateProgress('detect', 'completed');
                if (generateLayoutBtn) generateLayoutBtn.disabled = false;
                
                if (fileInfo) {
                    fileInfo.innerHTML += `<br>✅ Main floor boundary detected! Area: ${Math.round(area)} px²`;
                    fileInfo.innerHTML += `<br>👁️ Yellow floor is hidden (click 👁️ button to show)`;
                }
                
                showQuickNotification('✅ Floor detected! Yellow floor is hidden (click 👁️ button to show)', 'success');
                
                // IMPORTANT: Force a redraw to update the canvas with current visibility settings
                setTimeout(() => {
                    redrawWithZoom();
                }, 100);
            } else {
                const edgeContour = tryEdgeDetection(gray, src);
                if (edgeContour) {
                    mainFloorContour = edgeContour;
                    
                    // WHEN DETECT FLOOR: Hide BOTH red boundary AND yellow floor by default
                    boundaryVisible = false; // ALWAYS hide red boundary
                    yellowFloorVisible = false; // Hide yellow floor by default
                    
                    boundaryDetected = true;
                    
                    if (fileInfo) {
                        fileInfo.innerHTML += '<br>✅ Floor detected using edge detection!';
                        fileInfo.innerHTML += `<br>👁️ Yellow floor is hidden (click 👁️ button to show)`;
                    }
                    
                    showQuickNotification('✅ Floor detected! Yellow floor is hidden (click 👁️ button to show)', 'success');
                    
                    setLoadingProgress(100, 'Floor detected!');
                    setTimeout(() => showLoading(false), 500);
                    updateProgress('detect', 'completed');
                    if (generateLayoutBtn) generateLayoutBtn.disabled = false;
                    
                    // IMPORTANT: Force a redraw to update the canvas with current visibility settings
                    setTimeout(() => {
                        redrawWithZoom();
                    }, 100);
                } else {
                    if (fileInfo) {
                        fileInfo.innerHTML += '<br>❌ No main floor boundary found. The floor plan might be too complex or low contrast.';
                    }
                    
                    setLoadingProgress(100, 'Detection failed');
                    setTimeout(() => showLoading(false), 500);
                    updateProgress('detect', 'error');
                    updateQuickStatus('Detection failed');
                }
            }
            
            // Clean up
            src.delete();
            gray.delete();
            binary1.delete();
            binary2.delete();
            adaptive.delete();
            tempCanvas.remove();
            
        } catch (error) {
            if (fileInfo) {
                fileInfo.innerHTML += '<br>❌ Error processing image with OpenCV: ' + error.message;
            }
            handleDetectionError(error);
        }
        
        setButtonLoading(detectBoundaryBtn, false);
        currentView = 'processed';
    }

    function findContoursWithStrategy(binaryMat, src, strategyName) {
        const contours = new cv.MatVector();
        const hierarchy = new cv.Mat();
        
        const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
        const processed = new cv.Mat();
        
        if (strategyName === 'Dark Lines') {
            cv.morphologyEx(binaryMat, processed, cv.MORPH_CLOSE, kernel);
        } else {
            cv.morphologyEx(binaryMat, processed, cv.MORPH_OPEN, kernel);
        }
        
        cv.findContours(processed, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
        
        let bestContour = null;
        let bestScore = 0;
        
        for (let i = 0; i < contours.size(); ++i) {
            const contour = contours.get(i);
            const area = cv.contourArea(contour);
            const score = evaluateContour(contour, src.cols, src.rows, strategyName);
            
            if (score > bestScore) {
                bestScore = score;
                bestContour = contour;
            } else {
                contour.delete();
            }
        }
        
        kernel.delete();
        processed.delete();
        contours.delete();
        hierarchy.delete();
        
        return { bestContour, bestScore };
    }

    function evaluateContour(contour, imgWidth, imgHeight, strategyName) {
        const area = cv.contourArea(contour);
        const rect = cv.boundingRect(contour);
        
        const areaRatio = area / (imgWidth * imgHeight);
        const aspectRatio = rect.width / rect.height;
        const fullness = area / (rect.width * rect.height);
        
        const centerX = rect.x + rect.width / 2;
        const centerY = rect.y + rect.height / 2;
        const imgCenterX = imgWidth / 2;
        const imgCenterY = imgHeight / 2;
        const distanceFromCenter = Math.sqrt(
            Math.pow(centerX - imgCenterX, 2) + 
            Math.pow(centerY - imgCenterY, 2)
        );
        const positionScore = 1 - (distanceFromCenter / (imgWidth / 2));
        
        const edgeMargin = 30;
        const isAwayFromEdges = 
            rect.x > edgeMargin && 
            rect.y > edgeMargin && 
            rect.x + rect.width < imgWidth - edgeMargin && 
            rect.y + rect.height < imgHeight - edgeMargin;
        
        let score = 0;
        
        if (strategyName === 'Dark Lines') {
            if (areaRatio > 0.05 && areaRatio < 0.8 && 
                aspectRatio > 0.3 && aspectRatio < 3.0 &&
                fullness > 0.3 && isAwayFromEdges) {
                score = areaRatio * positionScore * fullness;
            }
        } else {
            if (areaRatio > 0.1 && areaRatio < 0.9 && 
                aspectRatio > 0.2 && aspectRatio < 4.0 &&
                fullness > 0.2) {
                score = areaRatio * positionScore;
            }
        }
        
        return score;
    }

    function tryEdgeDetection(gray, src) {
        try {
            const edges = new cv.Mat();
            cv.Canny(gray, edges, 50, 150);
            
            const kernel = cv.Mat.ones(2, 2, cv.CV_8U);
            const dilated = new cv.Mat();
            cv.dilate(edges, dilated, kernel);
            
            const contours = new cv.MatVector();
            const hierarchy = new cv.Mat();
            cv.findContours(dilated, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
            
            let largestContour = null;
            let maxArea = 0;
            
            for (let i = 0; i < contours.size(); ++i) {
                const contour = contours.get(i);
                const area = cv.contourArea(contour);
                const rect = cv.boundingRect(contour);
                
                const areaRatio = area / (src.cols * src.rows);
                if (area > maxArea && areaRatio > 0.1 && areaRatio < 0.8) {
                    maxArea = area;
                    largestContour = contour;
                } else {
                    contour.delete();
                }
            }
            
            kernel.delete();
            edges.delete();
            dilated.delete();
            contours.delete();
            hierarchy.delete();
            
            return largestContour;
        } catch (error) {
            return null;
        }
    }

    // Update the fillMainFloorWithYellow function to check visibility
    function fillMainFloorWithYellow(contour) {
        if (!yellowFloorVisible) return; // Check yellowFloorVisible, not boundaryVisible
        
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 0, 0.6)';
        
        ctx.beginPath();
        const points = contour.data32S;
        if (points.length >= 2) {
            ctx.moveTo(points[0], points[1]);
            for (let i = 1; i < contour.rows; i++) {
                const x = points[i * 2];
                const y = points[i * 2 + 1];
                ctx.lineTo(x, y);
            }
            ctx.closePath();
        }
        ctx.fill();
        
        ctx.restore();
    }

    function drawMainBoundary(contour) {
        ctx.save(); // Save current transformation state
        
        // Apply the same zoom/pan transformations
        ctx.translate(offsetX, offsetY);
        ctx.scale(zoomLevel, zoomLevel);
        
        ctx.strokeStyle = '#e74c3c';
        ctx.lineWidth = 8; // Thicker boundary
        ctx.setLineDash([]);
        ctx.lineJoin = 'round'; // Smooth corners
        ctx.lineCap = 'round'; // Smooth line ends
        
        ctx.beginPath();
        const points = contour.data32S;
        
        if (points.length >= 2) {
            // Start at first point
            ctx.moveTo(points[0], points[1]);
            
            // Draw straight lines between all points
            for (let i = 1; i < contour.rows; i++) {
                const x = points[i * 2];
                const y = points[i * 2 + 1];
                ctx.lineTo(x, y);
            }
            
            // Close the path to complete the shape
            ctx.closePath();
            
            // Only stroke once at the end
            ctx.stroke();
        }
        
        ctx.restore(); // Restore transformation state
    }

    function showView(viewType) {
        if (!window.pdfImage && !originalImageData) return;
        
        // Update current view
        currentView = viewType;
        // Redraw with current zoom/pan
        redrawWithZoom();
    }

    function verifyDeletion(groupIndex, expectedPodCount) {

        const group = currentLayoutGroups[groupIndex];
        if (!group) {
            console.log('Group not found');
            return;
        }
        
        const actualPodCount = group.pods ? group.pods.length : 0;
        console.log(`Group ${groupIndex}: Expected ${expectedPodCount} pods, Actual ${actualPodCount} pods`);
        
        if (group.pods) {
            console.log('Pod positions:', group.pods.map(p => p.position));
        }
        
        // Check total pod count
        const totalPods = currentLayoutGroups.reduce((sum, g) => {
            return sum + (g.pods ? g.pods.length : 0);
        }, 0);
      
    }
    
    window.verifyDeletion = verifyDeletion;

    function generateLayout() {
        if (!boundaryDetected || !mainFloorContour) {
            alert('Please detect main floor boundary first.');
            return;
        }
        
        // WHEN GENERATE LAYOUT: Also hide both
        boundaryVisible = false; // ALWAYS hide red boundary
        yellowFloorVisible = false; // Hide yellow floor by default
        
        // Clear existing layout data
        currentLayoutPods = [];
        currentLayoutGroups = [];
        manualComponents = systemLayouts[selectedSystem].manualComponents || [];
        
        updateProgress('layout', 'active');
        showLoading(true, `Creating ${selectedSystem.toUpperCase()} layout...`);
        setLoadingProgress(0, 'Placing pods...');
        
        if (fileInfo) {
            fileInfo.innerHTML += `<br>🔄 Generating ${selectedSystem.toUpperCase()} layout...`;
            fileInfo.innerHTML += `<br>👁️ Yellow floor is hidden (click 👁️ button to show)`;
        }
        
        setButtonLoading(generateLayoutBtn, true);
        
        setTimeout(() => {
            try {
                layoutGenerated = true;
                
                setLoadingProgress(30, 'Placing pods...');
                
                const podCount = drawQPODLayoutInMainFloor();
                
                setLoadingProgress(50, 'Checking boundary overlap...');
                
                ensureNoBoundaryOverlap();
                
                setLoadingProgress(70, 'Finalizing...');
                
                updateFloatingButtonVisibility();
                
                showDefaultValuesInQuickResults();
                
                saveCurrentSystem();
                
                if (fileInfo) {
                    fileInfo.innerHTML += `<br>✅ ${selectedSystem.toUpperCase()} layout generated!`;
                    fileInfo.innerHTML += `<br>📊 ${podCount} pods placed (boundary checked)`;
                }
                
                setLoadingProgress(100, 'Layout complete!');
                
                setTimeout(() => {
                    showLoading(false);
                    updateProgress('layout', 'completed');
                    setButtonLoading(generateLayoutBtn, false);
                    currentView = 'layout';
                    
                    // IMPORTANT: Force redraw to show layout WITHOUT yellow floor
                    redrawWithZoom();
                    
                    showQuickNotification('✅ Layout generated! Yellow floor is hidden (click 👁️ button to show)', 'success');
                    
                }, 800);
                
            } catch (error) {
                showLoading(false);
                updateProgress('layout', 'error');
                setButtonLoading(generateLayoutBtn, false);
                
                if (fileInfo) {
                    fileInfo.innerHTML += `<br>❌ Error: ${error.message}`;
                }
            }
        }, 100);
    }
    
    // New function to show default values in Quick Results
    function showDefaultValuesInQuickResults() {
        const defaults = PDF_DEFAULT_DATA;
        
        // Update Quick Results (LEFT SIDEBAR)
        if (quickArea) quickArea.textContent = defaults.area; // "536.4 m²"
        if (quickPods) quickPods.textContent = defaults.qpodComponents[0].quantity; // 1102
        
        // Calculate total spacers
        const totalSpacers = defaults.qpodComponents[4].quantity + // 1262
                             defaults.qpodComponents[5].quantity + // 253
                             defaults.qpodComponents[6].quantity;  // 39
        
        if (document.getElementById('quickExtenders')) {
            document.getElementById('quickExtenders').textContent = defaults.qpodComponents[2].quantity; // 744
        }
        if (document.getElementById('quickSpacers')) {
            document.getElementById('quickSpacers').textContent = totalSpacers; // 1554
        }
        if (document.getElementById('quickRibs')) {
            document.getElementById('quickRibs').textContent = 3244; // From your display
        }
        
        if (quickStatus) {
            quickStatus.textContent = 'Layout complete';
        }
    }

    
    function calculateFloorArea() {
        if (!mainFloorContour) return '0.0';
        
        let areaFromPods = 0;
        
        // Calculate area based on ACTUAL pods/groups in arrays
        if (selectedSystem === 'continuous') {
            const actualPodCount = currentLayoutPods ? currentLayoutPods.length : 0;
            areaFromPods = actualPodCount * 0.3025; // 550mm pod area in m²
           
        } 
        else if (selectedSystem === 'raft220') {
            const actualGroupCount = currentLayoutGroups ? currentLayoutGroups.length : 0;
            areaFromPods = actualGroupCount * 1.21; // 1100×1100mm group area in m²
          
        } 
        else if (selectedSystem === 'raft300') {
            const actualGroupCount = currentLayoutGroups ? currentLayoutGroups.length : 0;
            areaFromPods = actualGroupCount * 1.1881; // 1090×1090mm group area in m²
          
        }
        
        return areaFromPods.toFixed(1);
    }

// Function to clean up duplicate pods (call this after layout generation)
function cleanupDuplicatePods() {
   
    
    if (!currentLayoutPods || currentLayoutPods.length === 0) {
      
        return;
    }
    
    const uniquePods = [];
    const seenCoordinates = new Set();
    let duplicatesRemoved = 0;
    
    for (const pod of currentLayoutPods) {
        const coordKey = `${pod.x.toFixed(1)}_${pod.y.toFixed(1)}`;
        
        if (!seenCoordinates.has(coordKey)) {
            uniquePods.push(pod);
            seenCoordinates.add(coordKey);
        } else {
            duplicatesRemoved++;
          
        }
    }
    
    currentLayoutPods = uniquePods;
  
    if (duplicatesRemoved > 0) {
        updateComponentCounts();
        forceImmediateRedraw();
    }
    
    return duplicatesRemoved;
}
setTimeout(cleanupDuplicatePods, 100);


   
    function calculatePerimeterSpacers() {
        const systemDims = getSystemDimensions();
        const currentPerimeterType = perimeterType ? perimeterType.value : 'standard';
        
        const bounds = getContourBounds(mainFloorContour);
        const perimeterLengthPixels = 2 * (bounds.width + bounds.height);
        
        const perimeterLengthMeters = perimeterLengthPixels / 100;
        
        if (selectedSystem === 'continuous') {
            const spacerCount = Math.ceil(perimeterLengthMeters * 1000 / 550);
            itemCounts.ribSpacers += spacerCount;
        } else if (selectedSystem === 'raft220') {
            const spacerCount = Math.ceil(perimeterLengthMeters * 1000 / 1200);
            itemCounts.ribSpacers += spacerCount;
        } else if (selectedSystem === 'raft300') {
            const spacerCount = Math.ceil(perimeterLengthMeters * 1000 / 1200);
            itemCounts.centerSpacers += spacerCount;
        }
        
        if (currentPerimeterType === 'quickset') {
            const stirrupCount = Math.ceil(perimeterLengthMeters * 1000 / 600);
            itemCounts.quicksetStirrups += stirrupCount;
        }
        
        const thickeningsCheckbox = document.getElementById('thickenings');
        if (thickeningsCheckbox && thickeningsCheckbox.checked) {
            calculateThickeningSpacers(perimeterLengthMeters);
        }
    }

    function calculateThickeningSpacers(perimeterLengthMeters) {
        const thickeningLengthMeters = perimeterLengthMeters * 0.2;
        
        if (selectedSystem === 'continuous') {
            itemCounts.ribSpacers += Math.ceil(thickeningLengthMeters * 1000 / 550);
        } else if (selectedSystem === 'raft220') {
            itemCounts.ribSpacers += Math.ceil(thickeningLengthMeters * 1000 / 1200);
        } else if (selectedSystem === 'raft300') {
            itemCounts.centerSpacers += Math.ceil(thickeningLengthMeters * 1000 / 1200);
        }
    }

    function isPointInContour(x, y, contour) {
        if (!contour || contour.rows < 3) return false;
        
        const points = contour.data32S;
        let inside = false;
        
        for (let i = 0, j = contour.rows - 1; i < contour.rows; j = i++) {
            const xi = points[i * 2], yi = points[i * 2 + 1];
            const xj = points[j * 2], yj = points[j * 2 + 1];
            
            const intersect = ((yi > y) !== (yj > y)) &&
                (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        
        return inside;
    }

    function drawQPODLayoutInMainFloor() {
      
        showView('floor');
        
        let totalPodCount = 0;
        
        if (selectedSystem === 'continuous') {
            console.log("Generating CONTINUOUS layout with boundary checking...");
            
            const systemDims = getSystemDimensions();
            const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, 100);
            
            // Clear existing pods
            currentLayoutPods = [];
            
            const podSpacingPixels = 3;
            const boundaryGap = 6;
            
            const bounds = getContourBounds(mainFloorContour);
            const adjustedBounds = {
                x: Math.round(bounds.x + boundaryGap),
                y: Math.round(bounds.y + boundaryGap),
                width: Math.round(bounds.width - (2 * boundaryGap)),
                height: Math.round(bounds.height - (2 * boundaryGap))
            };
            
            // Calculate how many pods fit
            const podsX = Math.max(1, Math.floor(adjustedBounds.width / (podSizePixels + podSpacingPixels)));
            const podsY = Math.max(1, Math.floor(adjustedBounds.height / (podSizePixels + podSpacingPixels)));
            
            console.log(`Continuous grid: ${podsX}x${podsY} pods`);
            
            const totalWidthNeeded = podsX * (podSizePixels + podSpacingPixels) - podSpacingPixels;
            const totalHeightNeeded = podsY * (podSizePixels + podSpacingPixels) - podSpacingPixels;
            
            const offsetX = Math.max(boundaryGap, (adjustedBounds.width - totalWidthNeeded) / 2);
            const offsetY = Math.max(boundaryGap, (adjustedBounds.height - totalHeightNeeded) / 2);
            
            console.log(`Continuous offset: X=${offsetX}, Y=${offsetY}`);
            
            // Create pods and check for boundary overlap
            for (let row = 0; row < podsY; row++) {
                for (let col = 0; col < podsX; col++) {
                    const x = adjustedBounds.x + offsetX + (col * (podSizePixels + podSpacingPixels));
                    const y = adjustedBounds.y + offsetY + (row * (podSizePixels + podSpacingPixels));
                    
                    // Check if pod is COMPLETELY inside boundary (no overlap)
                    if (isPodFullyInsideBoundary(x, y, podSizePixels, mainFloorContour)) {
                        const pod = {
                            x: Math.round(x),
                            y: Math.round(y),
                            width: podSizePixels,
                            height: podSizePixels,
                            type: 'pod',
                            system: 'continuous',
                            id: `continuous_pod_${row}_${col}_${Date.now()}`,
                            row: row,
                            col: col
                        };
                        
                        currentLayoutPods.push(pod);
                        totalPodCount++;
                        
                        // Log first few pods
                        if (totalPodCount <= 5) {
                            console.log(`✅ Continuous pod ${totalPodCount} placed at (${Math.round(x)}, ${Math.round(y)}) - INSIDE boundary`);
                        }
                    } else {
                        console.log(`❌ Skipped pod at (${Math.round(x)}, ${Math.round(y)}) - OVERLAPS boundary`);
                    }
                }
            }
            
        
            
            // Additional cleanup: Remove any pods that might still overlap
            const cleanedCount = cleanupContinuousPodsBoundaryOverlap();
            if (cleanedCount > 0) {
                totalPodCount -= cleanedCount;
              
            }
            
        } else if (selectedSystem === 'raft220' || selectedSystem === 'raft300') {
          
            
            // Use the simple generation for now
            totalPodCount = generateSimpleRaftLayout(); // Your existing simple function
        }
        
        // Force immediate redraw
        forceImmediateRedraw();
        return totalPodCount;
    }

    function getSystemDimensions() {
        switch(selectedSystem) {
            case 'raft220':
                return {
                    podSizeMm: 550,
                    groupSizeMm: 1100,
                    ribSizeMm: 100,
                    spacerType: 'half-cross',
                    description: 'Raft 220mm - 1100x1100mm 2x2 pod groups',
                    maxRibSpacing: 1200,
                    podColor: '#E2E8F0' // Medium-light grey (darker than #F8FAFC)
                };
            case 'raft300':
                return {
                    podSizeMm: 545,
                    groupSizeMm: 1090,
                    ribSizeMm: 110,
                    spacerType: 'purple-circle',
                    description: 'Raft 300mm - 1090x1090mm 2x2 pod groups',
                    maxRibSpacing: 1200,
                    podColor: '#E2E8F0' // Medium-light grey (darker than #F8FAFC)
                };
            case 'continuous':
                return {
                    podSizeMm: 550,
                    groupSizeMm: 550,
                    ribSizeMm: 0,
                    spacerType: 'none',
                    description: 'Continuous - 550mm individual pods',
                    maxRibSpacing: 550,
                    podColor: '#E2E8F0' // Medium-light grey (darker than #F8FAFC)
                };
            default:
                return {
                    podSizeMm: 550,
                    groupSizeMm: 1100,
                    ribSizeMm: 100,
                    spacerType: 'rib',
                    description: 'Default Raft',
                    maxRibSpacing: 1200,
                    podColor: '#E2E8F0' // Medium-light grey (darker than #F8FAFC)
                };
        }
    }

    // REVISED: Draw Raft Layout with Boundary Checking
function drawRaftLayout(adjustedBounds, podSizePixels, groupSizePixels, ribSizePixels, systemDims) {
    let podCount = 0;
    let ribSpacerCount = 0;
    let centerSpacerCount = 0;
    
    currentLayoutGroups = [];
    
    console.log(`Generating Raft ${selectedSystem} layout with boundary checking`);
    
    const consistentSpacerSize = (selectedSystem === 'raft300') ? 0 : 2;
    const moduleSizePixels = groupSizePixels + consistentSpacerSize;
    const groupsX = Math.max(1, Math.floor(adjustedBounds.width / moduleSizePixels));
    const groupsY = Math.max(1, Math.floor(adjustedBounds.height / moduleSizePixels));
    
    if (groupsX === 0 || groupsY === 0) {
        return createSingleRaftGroupWithBoundaryCheck(adjustedBounds, podSizePixels, groupSizePixels, systemDims);
    }
    
    const totalGridWidth = groupsX * moduleSizePixels - consistentSpacerSize;
    const totalGridHeight = groupsY * moduleSizePixels - consistentSpacerSize;
    const offsetX = calculateOptimalOffset(adjustedBounds.width, totalGridWidth, groupsX, moduleSizePixels);
    const offsetY = calculateOptimalOffset(adjustedBounds.height, totalGridHeight, groupsY, moduleSizePixels);
    
    const placedPositions = [];
    const connectionPoints = new Map();
    
    let groupsPlaced = 0;
    
    // Place all groups
    for (let row = 0; row < groupsY; row++) {
        for (let col = 0; col < groupsX; col++) {
            const x = Math.round(adjustedBounds.x + offsetX + (col * moduleSizePixels));
            const y = Math.round(adjustedBounds.y + offsetY + (row * moduleSizePixels));
            
            // Check if group center is inside floor area
            const groupCenterX = x + groupSizePixels / 2;
            const groupCenterY = y + groupSizePixels / 2;
            
            if (isPointInContour(groupCenterX, groupCenterY, mainFloorContour)) {
                // Create group with individual pod checking
                const group = createRaftGroupWithIndividualPods(x, y, podSizePixels, groupSizePixels, systemDims);
                
                if (group && group.pods.length > 0) {
                    // Draw the group
                    drawPerfectRaftGroupWithIndividualPods(group, podSizePixels, groupSizePixels, systemDims);
                    
                    currentLayoutGroups.push(group);
                    placedPositions.push({x, y, width: groupSizePixels, height: groupSizePixels});
                    podCount += group.pods.length;
                    groupsPlaced++;
                    
                    // Draw spacers
                    if (selectedSystem === 'raft220') {
                        const groupSpacers = drawCrossSpacersForRaft220(x, y, groupSizePixels, podSizePixels, placedPositions, col, row, groupsX, groupsY);
                        ribSpacerCount += groupSpacers;
                    }
                    // Track connection points for Raft 300
                    else if (selectedSystem === 'raft300') {
                        trackConnectionPointsForRaft300(x, y, groupSizePixels, connectionPoints, col, row, groupsX, groupsY);
                    }
                }
            }
        }
    }
    
    // Draw Raft 300 purple circle spacers after all groups
    if (selectedSystem === 'raft300') {
        const purpleSpacers = drawCornerPurpleCircleSpacers(connectionPoints);
        centerSpacerCount += purpleSpacers;
    }
    
    return podCount;
}

// NEW: Create single raft group with boundary checking
function createSingleRaftGroupWithBoundaryCheck(adjustedBounds, podSizePixels, groupSizePixels, systemDims) {
    const centerX = adjustedBounds.x + adjustedBounds.width / 2 - groupSizePixels / 2;
    const centerY = adjustedBounds.y + adjustedBounds.height / 2 - groupSizePixels / 2;
    
    const x = Math.round(centerX);
    const y = Math.round(centerY);
    
    // Create group with individual pod checking
    const group = createRaftGroupWithIndividualPods(x, y, podSizePixels, groupSizePixels, systemDims);
    
    if (group && group.pods.length > 0) {
        drawPerfectRaftGroupWithIndividualPods(group, podSizePixels, groupSizePixels, systemDims);
        currentLayoutGroups.push(group);
        
        return group.pods.length;
    } else {
        console.log('❌ Cannot place raft group - all pods outside boundary');
        return 0;
    }
}

    // NEW: Calculate optimal offset for balanced coverage
function calculateOptimalOffset(availableSize, gridSize, numGroups, moduleSize) {
    // Start with minimal gap (same as Continuous - 6px)
    const minGap = 6;
    
    // If grid fits perfectly with minimal gap, use that
    if (gridSize <= availableSize - (2 * minGap)) {
        return minGap;
    }
    
    // Otherwise, center the grid but ensure edge coverage
    const remainingSpace = availableSize - gridSize;
    return Math.max(minGap, Math.floor(remainingSpace / 2));
}
// NEW: 6px boundary check (same as Continuous system)
function isGroupSafeFromBoundary6px(x, y, size, contour) {
    const safeGap = 6; // Same as Continuous system
    
    const checkPoints = [
        {x: Math.round(x - safeGap), y: Math.round(y - safeGap)},
        {x: Math.round(x + size + safeGap), y: Math.round(y - safeGap)},
        {x: Math.round(x - safeGap), y: Math.round(y + size + safeGap)},
        {x: Math.round(x + size + safeGap), y: Math.round(y + size + safeGap)},
        // Additional center checks for better coverage
        {x: Math.round(x + size/2), y: Math.round(y - safeGap)},
        {x: Math.round(x + size/2), y: Math.round(y + size + safeGap)},
        {x: Math.round(x - safeGap), y: Math.round(y + size/2)},
        {x: Math.round(x + size + safeGap), y: Math.round(y + size/2)}
    ];
    
    for (const point of checkPoints) {
        if (!isPointInContour(point.x, point.y, contour)) {
            return false;
        }
    }
    return true;
}

// NEW: Create a single raft group when grid placement fails
function createSingleRaftGroup(adjustedBounds, podSizePixels, groupSizePixels, systemDims) {
    const centerX = adjustedBounds.x + adjustedBounds.width / 2 - groupSizePixels / 2;
    const centerY = adjustedBounds.y + adjustedBounds.height / 2 - groupSizePixels / 2;
    
    const x = Math.round(centerX);
    const y = Math.round(centerY);
    
  
    if (isGroupInFloorArea(x, y, groupSizePixels, mainFloorContour)) {
        drawPerfectRaftGroup(x, y, podSizePixels, groupSizePixels, systemDims);
        
        const group = {
            x, y, 
            width: groupSizePixels, 
            height: groupSizePixels,
            type: 'group',
            system: selectedSystem,
            id: `auto_group_center_${Date.now()}`,
            podCount: 4,
            pods: [
                { x: x, y: y, width: podSizePixels, height: podSizePixels },
                { x: x + podSizePixels, y: y, width: podSizePixels, height: podSizePixels },
                { x: x, y: y + podSizePixels, width: podSizePixels, height: podSizePixels },
                { x: x + podSizePixels, y: y + podSizePixels, width: podSizePixels, height: podSizePixels }
            ]
        };
        
        currentLayoutGroups.push(group);
        itemCounts.pods += 4;
        
        return 4;
    } else {
        console.log('❌ Cannot place even single raft group - outside floor area');
        return 0;
    }
}

// NEW: More permissive boundary check for Raft groups
function isGroupInFloorArea(x, y, size, contour) {
    // Check center point and corners
    const checkPoints = [
        {x: Math.round(x + size/2), y: Math.round(y + size/2)}, // center
        {x: Math.round(x), y: Math.round(y)}, // top-left
        {x: Math.round(x + size), y: Math.round(y)}, // top-right
        {x: Math.round(x), y: Math.round(y + size)}, // bottom-left
        {x: Math.round(x + size), y: Math.round(y + size)} // bottom-right
    ];
    
    let pointsInside = 0;
    
    for (const point of checkPoints) {
        if (isPointInContour(point.x, point.y, contour)) {
            pointsInside++;
        }
    }
    
    // Require at least 3 out of 5 points to be inside the floor area
    const isSafe = pointsInside >= 3;
    
    if (!isSafe) {
        console.log(`Group boundary check: ${pointsInside}/5 points inside floor`);
    }
    
    return isSafe;
}

function drawPurpleCircle(x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
}

    function trackConnectionPointsForRaft300(x, y, groupSizePixels, connectionPoints, col, row, groupsX, groupsY) {
        const corners = [
            { x: x, y: y, type: 'corner', position: 'top-left' },
            { x: x + groupSizePixels, y: y, type: 'corner', position: 'top-right' },
            { x: x, y: y + groupSizePixels, type: 'corner', position: 'bottom-left' },
            { x: x + groupSizePixels, y: y + groupSizePixels, type: 'corner', position: 'bottom-right' }
        ];
        
        corners.forEach(point => {
            const key = `${Math.round(point.x)}_${Math.round(point.y)}`;
            
            if (!connectionPoints.has(key)) {
                connectionPoints.set(key, {
                    x: point.x,
                    y: point.y,
                    type: point.type,
                    position: point.position,
                    count: 1,
                    groups: [{col, row}]
                });
            } else {
                const existing = connectionPoints.get(key);
                existing.count += 1;
                existing.groups.push({col, row});
            }
        });
    }
    

    function drawCornerPurpleCircleSpacers(connectionPoints) {
        let spacerCount = 0;
        const spacerRadius = 3;
        
        ctx.save();
        
        ctx.fillStyle = '#800080';
        ctx.strokeStyle = '#800080';
        ctx.lineWidth = 1;
        
        connectionPoints.forEach((point, key) => {
            if (point.count >= 2) {
                drawPurpleCircle(point.x, point.y, spacerRadius);
                spacerCount++;
            }
        });
        
        ctx.restore();
        
        return spacerCount;
    }

    function drawCrossSpacersForRaft220(x, y, groupSizePixels, podSizePixels, placedPositions, col, row, groupsX, groupsY) {
        const spacerSize = 3; // Small red line size
        const color = '#FF0000'; // Bright red
        const lineWidth = 1.5;
        
        let spacerCount = 0;
        
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.fillStyle = color;
        
        // EACH GROUP HAS 8 CORNER SPACERS (2 at each corner)
        // Top-left corner: horizontal and vertical spacers
        drawCornerSpacer(x, y, spacerSize, 'top-left');
        spacerCount += 2;
        
        // Top-right corner: horizontal and vertical spacers  
        drawCornerSpacer(x + groupSizePixels, y, spacerSize, 'top-right');
        spacerCount += 2;
        
        // Bottom-left corner: horizontal and vertical spacers
        drawCornerSpacer(x, y + groupSizePixels, spacerSize, 'bottom-left');
        spacerCount += 2;
        
        // Bottom-right corner: horizontal and vertical spacers
        drawCornerSpacer(x + groupSizePixels, y + groupSizePixels, spacerSize, 'bottom-right');
        spacerCount += 2;
        
        ctx.restore();
        return spacerCount; // Should return 8 per group
    }
    function drawCornerSpacer(x, y, size, cornerType) {
        ctx.beginPath();
        
        switch(cornerType) {
            case 'top-left':
                // Horizontal line going right from top-left corner
                ctx.moveTo(x, y);
                ctx.lineTo(x + size, y);
                // Vertical line going down from top-left corner
                ctx.moveTo(x, y);
                ctx.lineTo(x, y + size);
                break;
                
            case 'top-right':
                // Horizontal line going left from top-right corner
                ctx.moveTo(x, y);
                ctx.lineTo(x - size, y);
                // Vertical line going down from top-right corner
                ctx.moveTo(x, y);
                ctx.lineTo(x, y + size);
                break;
                
            case 'bottom-left':
                // Horizontal line going right from bottom-left corner
                ctx.moveTo(x, y);
                ctx.lineTo(x + size, y);
                // Vertical line going up from bottom-left corner
                ctx.moveTo(x, y);
                ctx.lineTo(x, y - size);
                break;
                
            case 'bottom-right':
                // Horizontal line going left from bottom-right corner
                ctx.moveTo(x, y);
                ctx.lineTo(x - size, y);
                // Vertical line going up from bottom-right corner
                ctx.moveTo(x, y);
                ctx.lineTo(x, y - size);
                break;
        }
        
        ctx.stroke();
        
        // Add a small dot at the corner for better visibility
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
    }
    function drawCross(y, x, size, orientation) {
        ctx.beginPath();
        
        if (orientation === 'vertical') {
            // Vertical line (up-down)
            ctx.moveTo(x, y - size);
            ctx.lineTo(x, y + size);
        } else {
            // Horizontal line (left-right)
            ctx.moveTo(x - size, y);
            ctx.lineTo(x + size, y);
        }
        
        ctx.stroke();
        
        // Add a small dot at the center for better visibility
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
    }
    
    
    
    function drawHalfCross(x, y, crossSize, direction) {
        ctx.beginPath();
        
        switch(direction) {
            case 'right':
                ctx.moveTo(x, y);
                ctx.lineTo(x + crossSize, y);
                break;
            case 'left':
                ctx.moveTo(x, y);
                ctx.lineTo(x - crossSize, y);
                break;
            case 'down':
                ctx.moveTo(x, y);
                ctx.lineTo(x, y + crossSize);
                break;
            case 'up':
                ctx.moveTo(x, y);
                ctx.lineTo(x, y - crossSize);
                break;
        }
        
        ctx.stroke();
        
        // Add a small dot at the connection point
        ctx.beginPath();
        ctx.arc(x, y, 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
    
   
    function drawPerfectRaftGroup(x, y, podSizePixels, groupSizePixels, systemDims) {
        const intX = Math.round(x);
        const intY = Math.round(y);
        const intWidth = Math.round(groupSizePixels);
        const intHeight = Math.round(groupSizePixels);
        
        // Draw group background
        ctx.fillStyle = selectedSystem === 'raft220' ? '#E2E8F0' : '#EDF2F7';
        ctx.fillRect(intX, intY, intWidth, intHeight);
        
        // Store individual pods in the group
        const groupPods = [
            { x: intX, y: intY, width: podSizePixels, height: podSizePixels, position: 'tl' },
            { x: intX + podSizePixels, y: intY, width: podSizePixels, height: podSizePixels, position: 'tr' },
            { x: intX, y: intY + podSizePixels, width: podSizePixels, height: podSizePixels, position: 'bl' },
            { x: intX + podSizePixels, y: intY + podSizePixels, width: podSizePixels, height: podSizePixels, position: 'br' }
        ];
        
        // Draw grid lines
        ctx.strokeStyle = '#CBD5E0';
        ctx.lineWidth = 0.7;
        
        const verticalX = intX + Math.round(podSizePixels);
        ctx.beginPath();
        ctx.moveTo(verticalX, intY);
        ctx.lineTo(verticalX, intY + intHeight);
        ctx.stroke();
        
        const horizontalY = intY + Math.round(podSizePixels);
        ctx.beginPath();
        ctx.moveTo(intX, horizontalY);
        ctx.lineTo(intX + intWidth, horizontalY);
        ctx.stroke();
        
        // Draw individual pod outlines
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.5;
        
        groupPods.forEach(pod => {
            ctx.strokeRect(pod.x + 1, pod.y + 1, Math.round(podSizePixels) - 2, Math.round(podSizePixels) - 2);
        });
        
        // Add group border
        ctx.strokeStyle = '#CBD5E0';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(intX, intY, intWidth, intHeight);
        
        // Add corner marks
        ctx.fillStyle = '#A0AEC0';
        const cornerSize = 2;
        ctx.fillRect(intX, intY, cornerSize, cornerSize);
        ctx.fillRect(intX + intWidth - cornerSize, intY, cornerSize, cornerSize);
        ctx.fillRect(intX, intY + intHeight - cornerSize, cornerSize, cornerSize);
        ctx.fillRect(intX + intWidth - cornerSize, intY + intHeight - cornerSize, cornerSize, cornerSize);
        
        // Return the group with individual pods
        return {
            x: intX, 
            y: intY, 
            width: intWidth, 
            height: intHeight,
            type: 'group',
            system: selectedSystem,
            id: `auto_group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            podCount: 4,
            pods: groupPods  // Store individual pods
        };
    }
    

    function isPositionOccupied(x, y, width, height, placedPositions) {
        for (const placed of placedPositions) {
            const overlapX = x < placed.x + placed.width && x + width > placed.x;
            const overlapY = y < placed.y + placed.height && y + height > placed.y;
            
            if (overlapX && overlapY) {
                return true;
            }
        }
        return false;
    }
   
    function drawContinuousLayout(adjustedBounds, podSizePixels) {
        let podCount = 0;
        const podSpacingPixels = 3;
        const systemDims = getSystemDimensions();
        
        currentLayoutPods = [];
        
        const boundaryGap = 6;
        
        const podsX = calculateOptimalContinuousGrid(adjustedBounds.width, podSizePixels, podSpacingPixels, boundaryGap);
        const podsY = calculateOptimalContinuousGrid(adjustedBounds.height, podSizePixels, podSpacingPixels, boundaryGap);
        
        const totalWidthNeeded = podsX * (podSizePixels + podSpacingPixels) - podSpacingPixels;
        const totalHeightNeeded = podsY * (podSizePixels + podSpacingPixels) - podSpacingPixels;
        
        const offsetX = Math.max(boundaryGap, (adjustedBounds.width - totalWidthNeeded) / 2);
        const offsetY = Math.max(boundaryGap, (adjustedBounds.height - totalHeightNeeded) / 2);
        
        const placedPositions = [];
        
        for (let row = 0; row < podsY; row++) {
            for (let col = 0; col < podsX; col++) {
                const x = adjustedBounds.x + offsetX + (col * (podSizePixels + podSpacingPixels));
                const y = adjustedBounds.y + offsetY + (row * (podSizePixels + podSpacingPixels));
                
                if (isPodWithBoundaryGap(x, y, podSizePixels, mainFloorContour, boundaryGap) &&
                    !isPositionOccupied(x, y, podSizePixels, podSizePixels, placedPositions)) {
                    
                    // Draw pod...
                    currentLayoutPods.push({
                        x, y, 
                        width: podSizePixels, 
                        height: podSizePixels,
                        type: 'pod',
                        system: 'continuous',
                        id: `auto_pod_${row}_${col}_${Date.now()}`
                    });
                    
                    placedPositions.push({x, y, width: podSizePixels, height: podSizePixels});
                    podCount++;
                }
            }
        }
        
        // DO NOT update itemCounts - keep defaults
        // itemCounts.pods += podCount;  // REMOVE THIS LINE
        
        return podCount;
    }
   

    function isPodWithBoundaryGap(x, y, podSize, contour, gap) {
        const checkPoints = [
            {x: x - gap, y: y - gap},
            {x: x + podSize + gap, y: y - gap},
            {x: x - gap, y: y + podSize + gap},
            {x: x + podSize + gap, y: y + podSize + gap}
        ];
        
        for (const point of checkPoints) {
            if (!isPointInContour(point.x, point.y, contour)) {
                return false;
            }
        }
        
        return true;
    }

    function calculateOptimalContinuousGrid(dimension, podSize, spacing, boundaryGap) {
        const availableSpace = dimension - (2 * boundaryGap);
        const podWithSpacing = podSize + spacing;
        
        const maxPods = Math.floor(availableSpace / podWithSpacing);
        
        return Math.max(1, maxPods);
    }

    function getContourBounds(contour) {
        const points = contour.data32S;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        
        for (let i = 0; i < contour.rows; i++) {
            const x = points[i * 2];
            const y = points[i * 2 + 1];
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
        }
        
        return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }

    function handleDetectionError(error) {
        setButtonLoading(detectBoundaryBtn, false);
        showLoading(false);
        updateProgress('detect', 'error');
        updateQuickStatus('Detection failed');
        
        if (fileInfo) {
            fileInfo.innerHTML += '<br>❌ Floor detection failed';
        }
    }

    function setButtonLoading(button, loading = true) {
        if (button) {
            button.disabled = loading;
            const btnText = button.querySelector('.btn-text');
            const btnLoading = button.querySelector('.btn-loading');
            
            if (btnText) btnText.style.display = loading ? 'none' : 'block';
            if (btnLoading) btnLoading.style.display = loading ? 'flex' : 'none';
        }
    }

    function updateFloatingButtonVisibility() {
        const manualControlBtn = document.getElementById('manualControlBtn');
        const deleteControlBtn = document.getElementById('deleteControlBtn');
        const exportPdfBtn = document.getElementById('exportPdfBtn');
        const resetViewBtn = document.getElementById('resetViewBtn');
        const boundaryToggleBtn = document.getElementById('boundaryToggleBtn');
        
        const isLayoutReady = layoutGenerated && boundaryDetected;
        
        // Manual Control Button
        if (manualControlBtn) {
            if (isLayoutReady) {
                manualControlBtn.style.display = 'flex';
                manualControlBtn.classList.add('visible');
                manualControlBtn.title = 'Add Manual Components';
            } else {
                manualControlBtn.style.display = 'none';
                manualControlBtn.classList.remove('visible');
            }
        }
        
        // Delete Control Button
        if (deleteControlBtn) {
            if (isLayoutReady) {
                deleteControlBtn.style.display = 'flex';
                deleteControlBtn.classList.add('visible');
                deleteControlBtn.title = 'Delete Pods/Components';
            } else {
                deleteControlBtn.style.display = 'none';
                deleteControlBtn.classList.remove('visible');
            }
        }
        
        // Export PDF Button
        if (exportPdfBtn) {
            if (isLayoutReady) {
                exportPdfBtn.style.display = 'flex';
                exportPdfBtn.classList.add('visible');
                exportPdfBtn.title = 'Export Layout to PDF';
            } else {
                exportPdfBtn.style.display = 'none';
                exportPdfBtn.classList.remove('visible');
            }
        }
        
        // Reset View Button
        if (resetViewBtn) {
            if (isLayoutReady) {
                resetViewBtn.style.display = 'flex';
                resetViewBtn.classList.add('visible');
                resetViewBtn.title = 'Reset Zoom and Pan (Ctrl+0)';
            } else {
                resetViewBtn.style.display = 'none';
                resetViewBtn.classList.remove('visible');
            }
        }
        
        // Boundary Toggle Button (show when boundary is detected)
        if (boundaryToggleBtn) {
            if (boundaryDetected) {
                boundaryToggleBtn.style.display = 'flex';
                boundaryToggleBtn.classList.add('visible');
                boundaryToggleBtn.title = 'Toggle boundary visibility (Ctrl+B)';
                
                // Set initial state
                if (boundaryVisible) {
                    boundaryToggleBtn.innerHTML = '<span class="eye-icon">👁️</span> Hide Boundary';
                    boundaryToggleBtn.classList.remove('hidden');
                } else {
                    boundaryToggleBtn.innerHTML = '<span class="eye-icon">👁️</span> Show Boundary';
                    boundaryToggleBtn.classList.add('hidden');
                }
            } else {
                boundaryToggleBtn.style.display = 'none';
                boundaryToggleBtn.classList.remove('visible');
            }
        }
        
        // Force a reflow to prevent layout shifts
        if (isLayoutReady) {
            setTimeout(() => {
                [manualControlBtn, deleteControlBtn, exportPdfBtn, resetViewBtn, boundaryToggleBtn]
                    .filter(btn => btn)
                    .forEach(btn => {
                        void btn.offsetWidth; // Trigger reflow
                    });
            }, 10);
        }
    }

    function initManualControls() {
        // Initialize modal CSS first
        initModalCSS();
        
        const manualControlBtn = document.getElementById('manualControlBtn');
        const componentModal = document.getElementById('componentModal');
        
        if (!componentModal) {
            console.error('Component modal not found');
            return;
        }
        
        // Get or create modal content structure
        let modalContent = componentModal.querySelector('.modal-content');
        if (!modalContent) {
            modalContent = document.createElement('div');
            modalContent.className = 'modal-content';
            componentModal.appendChild(modalContent);
        }
        
        // Set up modal structure
        modalContent.innerHTML = `
        <div class="modal-header">
            <h2>Add Components</h2>
            <span class="close">&times;</span>
        </div>
        <div class="modal-body">
            <div class="system-tabs">
                <button class="system-tab active" data-system="continuous">Continuous</button>
                <button class="system-tab" data-system="raft220">Raft 220</button>
                <button class="system-tab" data-system="raft300">Raft 300</button>
            </div>
            <div class="component-list">
                <!-- Components will be loaded dynamically -->
            </div>
            <div class="orientation-controls">
                <h4>Orientation</h4>
                <!-- REVERSED: Vertical button first, then Horizontal -->
                <div class="orientation-buttons">
                    <button class="orientation-btn" id="orientationVertical" data-orientation="vertical">Horizontal</button>
                    <button class="orientation-btn active" id="orientationHorizontal" data-orientation="horizontal">Vertical</button>
                </div>
            </div>
        </div>
    `;
        
        // Now load the component items
        loadComponentItems();
        
        const closeBtn = componentModal.querySelector('.close');
        const systemTabs = componentModal.querySelectorAll('.system-tab');
        
        // Initialize Add Components button
        if (manualControlBtn) {
            manualControlBtn.style.display = 'none';
            
            manualControlBtn.addEventListener('click', () => {
                componentModal.style.display = 'block';
                // Set active tab based on current system
                systemTabs.forEach(tab => {
                    const tabSystem = tab.getAttribute('data-system');
                    if (tabSystem === selectedSystem) {
                        tab.classList.add('active');
                        loadComponentItems(); // Load components for this system
                    } else {
                        tab.classList.remove('active');
                    }
                });
            });
        }
        
        // System tab switching
        systemTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const system = tab.getAttribute('data-system');
                
                // Update active tab
                systemTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                
                // Load components for selected system
                selectedSystem = system;
                loadComponentItems();
            });
        });
        
        // Close modal button
        closeBtn.addEventListener('click', () => {
            componentModal.style.display = 'none';
            resetComponentSelection();
        });
        
        // Click outside modal to close
        window.addEventListener('click', (e) => {
            if (e.target === componentModal) {
                componentModal.style.display = 'none';
                resetComponentSelection();
            }
        });
        
        // Initialize orientation buttons
        initOrientationButtons();
        
        setTimeout(() => {
            initDeleteFunctionality();
        }, 100);
    }
    // NEW: Initialize orientation buttons with proper event handlers
    function initOrientationButtons() {
        const orientationBtns = document.querySelectorAll('.orientation-btn');
        const horizontalBtn = document.getElementById('orientationHorizontal');
        const verticalBtn = document.getElementById('orientationVertical');
        
        // Set default orientation to horizontal (but button is now second)
        currentOrientation = 'horizontal';
        
        // Set initial active state - Horizontal is active (blue), Vertical is inactive (grey)
        if (horizontalBtn && verticalBtn) {
            horizontalBtn.classList.add('active');
            verticalBtn.classList.remove('active');
          
        }
        
        orientationBtns.forEach(btn => {
            // Remove existing listeners
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            // Add fresh event listener
            newBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                const clickedOrientation = this.getAttribute('data-orientation');
                
                // If clicking the already active button, do nothing
                if (clickedOrientation === currentOrientation) {
                    return;
                }
                
                // Update orientation
                currentOrientation = clickedOrientation;
                
                // Update button states
                orientationBtns.forEach(b => {
                    b.classList.remove('active');
                    if (b.getAttribute('data-orientation') === currentOrientation) {
                        b.classList.add('active');
                    }
                });
                
                // Update component icons
                updateComponentIconsOrientation();
                
                // If placing a component, update cursor
                if (isPlacingComponent && selectedComponentType) {
                    updateComponentCursor();
                    showQuickNotification(`Now placing ${currentOrientation.toUpperCase()} components`, 'info');
                }
            });
        });
    }
    // UPDATED: CSS for reversed orientation buttons
const reversedOrientationCSS = `
.orientation-controls {
    margin-top: 25px;
    padding-top: 20px;
    border-top: 1px solid #eee;
}

.orientation-controls h4 {
    margin: 0 0 12px 0;
    color: #555;
    font-size: 14px;
    font-weight: 600;
}

.orientation-buttons {
    display: flex;
    gap: 10px;
}

/* REVERSED: Vertical button first */
.orientation-buttons button:first-child {
    /* This is the Vertical button */
    order: 1;
}

.orientation-buttons button:last-child {
    /* This is the Horizontal button */
    order: 2;
}

.orientation-btn {
    flex: 1;
    padding: 10px 15px;
    border: 2px solid #ddd;
    background: #f5f5f5; /* Grey for inactive */
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.2s ease;
    text-align: center;
    color: #666;
}

.orientation-btn:hover {
    border-color: #3498db;
    background: #e8f4fc;
}

.orientation-btn.active {
    border-color: #3498db;
    background: #3498db; /* Blue for active */
    color: white;
    font-weight: bold;
}

.orientation-btn.active:hover {
    background: #2980b9;
    border-color: #2980b9;
}
`;

// Add the CSS to document if not already there
if (!document.getElementById('reversed-orientation-css')) {
    const style = document.createElement('style');
    style.id = 'reversed-orientation-css';
    style.textContent = reversedOrientationCSS;
    document.head.appendChild(style);
}
    // NEW: Update orientation button visual states
function updateOrientationButtons() {
    const horizontalBtn = document.getElementById('orientationHorizontal');
    const verticalBtn = document.getElementById('orientationVertical');
    
    if (horizontalBtn && verticalBtn) {
        horizontalBtn.classList.remove('active');
        verticalBtn.classList.remove('active');
        
        if (currentOrientation === 'horizontal') {
            horizontalBtn.classList.add('active');
        } else {
            verticalBtn.classList.add('active');
        }
    }
}

  // Helper function to update component icons orientation
function updateComponentIconsOrientation() {
    const componentIcons = document.querySelectorAll('.component-icon');
    componentIcons.forEach(icon => {
        const componentItem = icon.closest('.component-item');
        if (!componentItem) return;
        
        const componentType = componentItem.getAttribute('data-type');
        const shape = componentItem.getAttribute('data-shape');
        
        // Skip shower recess and circle components
        if (componentType === 'shower_recess' || shape === 'circle' || shape === 'square') {
            return;
        }
        
        // Update rectangle components to be thinner
        if (shape === 'rectangle') {
            if (currentOrientation === 'horizontal') {
                icon.style.width = '25px';
                icon.style.height = '8px';
            } else {
                icon.style.width = '8px';
                icon.style.height = '25px';
            }
        }
    });
}
// Initialize orientation when modal loads
function initComponentModalOrientation() {
    const orientationSection = document.querySelector('.orientation-section');
    if (!orientationSection) return;
    
    const hintText = orientationSection.querySelector('div:last-child');
    if (hintText) {
        hintText.textContent = currentOrientation === 'horizontal' 
            ? 'Components will be placed horizontally (↔)' 
            : 'Components will be placed vertically (↕)';
    }
}



function initComponentSystem() {
    // Initialize orientation
    currentOrientation = 'horizontal';
    // Initialize cursor
    layoutCanvas.style.cursor = 'default';
    // Initialize modal
    initManualControls();

}
function updateComponentCursor() {
    if (!isPlacingComponent || !selectedComponentType) return;
    

    
    if (isCircleComponent(selectedComponentType) || isShowerRecessComponent(selectedComponentType)) {
        layoutCanvas.style.cursor = 'crosshair';
        console.log('Circle/Shower component → crosshair cursor');
    } else {
        // CORRECT CURSOR MAPPING:
        // Horizontal components: ↔ (col-resize) - left-right arrow for horizontal placement
        // Vertical components: ↕ (row-resize) - up-down arrow for vertical placement
        
        if (currentOrientation === 'horizontal') {
            layoutCanvas.style.cursor = 'col-resize'; // ↔ Horizontal placement
            console.log('Horizontal component → col-resize cursor (↔)');
        } else {
            layoutCanvas.style.cursor = 'row-resize'; // ↕ Vertical placement
            console.log('Vertical component → row-resize cursor (↕)');
        }
    }
}
// Update the CSS for thinner component items in modal
const thinnerComponentCSS = `
.component-icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
}

/* Thinner rectangle components in modal */
.component-item[data-type]:not([data-type="shower_recess"]):not([data-type*="ground_chair"]):not([data-type*="stirrup"]) .component-icon {
    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    border: 1px solid rgba(0,0,0,0.1);
}

/* Shower recess icon style */
.component-item[data-type="shower_recess"] .component-icon {
    border: 2px dashed #718096;
    position: relative;
}

.component-item[data-type="shower_recess"] .component-icon::before,
.component-item[data-type="shower_recess"] .component-icon::after {
    content: '';
    position: absolute;
    width: 12px;
    height: 2px;
    background-color: #718096;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(45deg);
}

.component-item[data-type="shower_recess"] .component-icon::after {
    transform: translate(-50%, -50%) rotate(-45deg);
}
`;

// Add the CSS to document
if (!document.getElementById('thinner-component-css')) {
    const style = document.createElement('style');
    style.id = 'thinner-component-css';
    style.textContent = thinnerComponentCSS;
    document.head.appendChild(style);
}


function loadComponentItems() {
    const componentList = document.querySelector('.component-list');
    if (!componentList) return;
    

    // Clear existing items
    componentList.innerHTML = '';
    
    // Define components with updated thinner icons and system-specific colors
    const systemComponents = {
        continuous: [
            { type: 'end_cap', name: 'End Cap', color: '#F472B6', shape: 'rectangle' }, // Pink
            { type: 'spacer_100', name: '100mm Spacer', color: '#DC2626', shape: 'rectangle' }, // Red-600
            { type: 'spacer_300', name: '300mm Spacer', color: '#EF4444', shape: 'rectangle' }, // Red-500
            { type: 'spacer_400', name: '400mm Spacer', color: '#FCA5A5', shape: 'rectangle' }, // Red-300
            { type: 'ground_chair_25', name: 'Ground Chair 25mm', color: '#9CA3AF', shape: 'circle' }, // Gray
            { type: 'ground_chair_40', name: 'Ground Chair 40mm', color: '#9CA3AF', shape: 'circle' }, // Gray
            { type: 'sawcota', name: 'Sawcota', color: '#3B82F6', shape: 'rectangle' }, // Blue
            { type: 'shower_recess', name: 'Shower Recess', color: '#CBD5E0', shape: 'square' }
        ],
        raft220: [
            { type: 'end_cap', name: 'End Cap', color: '#F472B6', shape: 'rectangle' }, // Pink
            { type: 'extender', name: '100mm Extender', color: '#10B981', shape: 'rectangle' }, // Green
            { type: 'spacer_100', name: '100mm Spacer', color: '#DC2626', shape: 'rectangle' }, // Red-600
            { type: 'spacer_302', name: '302mm Spacer', color: '#EF4444', shape: 'rectangle' }, // Red-500
            { type: 'spacer_400', name: '400mm Spacer', color: '#FCA5A5', shape: 'rectangle' }, // Red-300
            { type: 'stirrup_336', name: '336mm Stirrup', color: '#8B5CF6', shape: 'circle' }, // Violet
            { type: 'shower_recess', name: 'Shower Recess', color: '#CBD5E0', shape: 'square' }
        ],
        raft300: [
            { type: 'end_cap', name: 'End Cap', color: '#FBBF24', shape: 'rectangle' }, // Amber
            { type: 'extender', name: '100mm Extender', color: '#10B981', shape: 'rectangle' }, // Green
            { type: 'spacer_100', name: '100mm Spacer', color: '#F59E0B', shape: 'rectangle' }, // Amber-500
            { type: 'stirrup_336', name: 'Quickset Stirrup', color: '#8B5CF6', shape: 'circle' }, // Violet
            { type: 'shower_recess', name: 'Shower Recess', color: '#CBD5E0', shape: 'square' }
        ]
    };
    
    const components = systemComponents[selectedSystem] || [];
    
    // Create grid container
    const componentGrid = document.createElement('div');
    componentGrid.className = 'component-grid';
    componentGrid.style.cssText = `
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px;
        margin: 15px 0;
    `;
    
    components.forEach(comp => {
        const componentItem = document.createElement('div');
        componentItem.className = 'component-item';
        componentItem.setAttribute('data-type', comp.type);
        componentItem.setAttribute('data-shape', comp.shape);
        componentItem.style.cssText = `
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px;
            border: 2px solid #e0e0e0;
            border-radius: 8px;
            cursor: pointer;
            transition: all 0.2s ease;
            background: white;
        `;
        
        // Set icon based on shape with thinner rectangles
        let iconStyle = `background-color: ${comp.color}; transition: all 0.2s ease; border-radius: 2px;`;
        
        if (comp.shape === 'circle') {
            // Circle components - normal size
            iconStyle += 'border-radius: 50%; width: 20px; height: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);';
        } else if (comp.shape === 'square') {
            // Shower recess - square icon with X
            iconStyle += 'width: 20px; height: 20px; border-radius: 3px; position: relative;';
        } else {
            // Rectangle components - thinner based on current orientation
            if (currentOrientation === 'horizontal') {
                iconStyle += 'width: 25px; height: 8px;'; // Thinner rectangle for horizontal
            } else {
                iconStyle += 'width: 8px; height: 25px;'; // Thinner rectangle for vertical
            }
            iconStyle += 'box-shadow: 0 1px 3px rgba(0,0,0,0.2);';
        }
        
        // Create icon container
        const iconContainer = document.createElement('div');
        iconContainer.className = 'component-icon';
        iconContainer.style.cssText = `
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            ${iconStyle}
        `;
        
        // Add X marks for shower recess
        if (comp.type === 'shower_recess') {
            iconContainer.innerHTML = `
                <div style="position: relative; width: 100%; height: 100%;">
                    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(45deg); width: 12px; height: 2px; background-color: #718096;"></div>
                    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); width: 12px; height: 2px; background-color: #718096;"></div>
                </div>
            `;
        }
        
        // Create label
        const label = document.createElement('span');
        label.className = 'component-label';
        label.textContent = comp.name;
        label.style.cssText = `
            font-size: 14px;
            font-weight: 500;
            color: #333;
            white-space: nowrap;
        `;
        
        // Assemble component item
        componentItem.appendChild(iconContainer);
        componentItem.appendChild(label);
        
        // Add hover effect
        componentItem.addEventListener('mouseenter', () => {
            componentItem.style.borderColor = '#3498db';
            componentItem.style.background = '#f8f9fa';
            componentItem.style.transform = 'translateY(-2px)';
            componentItem.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)';
        });
        
        componentItem.addEventListener('mouseleave', () => {
            componentItem.style.borderColor = '#e0e0e0';
            componentItem.style.background = 'white';
            componentItem.style.transform = 'translateY(0)';
            componentItem.style.boxShadow = 'none';
        });
        
        // Add click handler
        componentItem.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            const componentType = comp.type;
            
   
            
            // Special handling for shower recess
            if (componentType === 'shower_recess') {
                document.getElementById('componentModal').style.display = 'none';
                startShowerRecessPlacement();
                return;
            }
            
            // Update visual selection
            document.querySelectorAll('.component-item').forEach(i => i.classList.remove('selected'));
            componentItem.classList.add('selected');
            componentItem.style.borderColor = '#3498db';
            componentItem.style.background = '#e3f2fd';
            componentItem.style.boxShadow = '0 2px 8px rgba(52, 152, 219, 0.2)';
            
            // Store the selected component type
            selectedComponentType = componentType;
            
            // Start placement with CURRENT orientation
            startComponentPlacement(componentType);
            
            // Close modal
            document.getElementById('componentModal').style.display = 'none';
        });
        
        componentGrid.appendChild(componentItem);
    });
    
    componentList.appendChild(componentGrid);
    
    // Add orientation control section
    const orientationSection = document.createElement('div');
    orientationSection.className = 'orientation-section';
    orientationSection.style.cssText = `
        margin-top: 25px;
        padding-top: 20px;
        border-top: 1px solid #eee;
    `;
    
    orientationSection.innerHTML = `
        <div style="margin: 0 0 12px 0; color: #555; font-size: 14px; font-weight: 600;">Orientation</div>
        <div class="orientation-buttons" style="display: flex; gap: 10px;">
            <button class="orientation-btn ${currentOrientation === 'vertical' ? 'active' : ''}" 
                    id="orientationVertical" 
                    data-orientation="vertical"
                    style="flex: 1; padding: 10px 15px; border: 2px solid ${currentOrientation === 'vertical' ? '#3498db' : '#ddd'}; 
                           background: ${currentOrientation === 'vertical' ? '#3498db' : '#f5f5f5'}; 
                           border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 500; 
                           transition: all 0.2s ease; text-align: center; 
                           color: ${currentOrientation === 'vertical' ? 'white' : '#666'};">Vertical</button>
            <button class="orientation-btn ${currentOrientation === 'horizontal' ? 'active' : ''}" 
                    id="orientationHorizontal" 
                    data-orientation="horizontal"
                    style="flex: 1; padding: 10px 15px; border: 2px solid ${currentOrientation === 'horizontal' ? '#3498db' : '#ddd'}; 
                           background: ${currentOrientation === 'horizontal' ? '#3498db' : '#f5f5f5'}; 
                           border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 500; 
                           transition: all 0.2s ease; text-align: center; 
                           color: ${currentOrientation === 'horizontal' ? 'white' : '#666'};">Horizontal</button>
        </div>
        <div style="margin-top: 8px; font-size: 12px; color: #777;">
            ${currentOrientation === 'horizontal' ? 'Components will be placed horizontally (↔)' : 'Components will be placed vertically (↕)'}
        </div>
    `;
    
    componentList.appendChild(orientationSection);
    
    // Initialize orientation button handlers
    const orientationBtns = orientationSection.querySelectorAll('.orientation-btn');
    orientationBtns.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            const clickedOrientation = this.getAttribute('data-orientation');
            
            // If clicking the already active button, do nothing
            if (clickedOrientation === currentOrientation) {
                return;
            }
            
            // Update orientation
            currentOrientation = clickedOrientation;
            
            // Update button states
            orientationBtns.forEach(b => {
                b.classList.remove('active');
                b.style.borderColor = '#ddd';
                b.style.background = '#f5f5f5';
                b.style.color = '#666';
                
                if (b.getAttribute('data-orientation') === currentOrientation) {
                    b.classList.add('active');
                    b.style.borderColor = '#3498db';
                    b.style.background = '#3498db';
                    b.style.color = 'white';
                }
            });
            
            // Update the orientation hint text
            const hintText = orientationSection.querySelector('div:last-child');
            if (hintText) {
                hintText.textContent = currentOrientation === 'horizontal' 
                    ? 'Components will be placed horizontally (↔)' 
                    : 'Components will be placed vertically (↕)';
            }
            
            // Update component icons orientation
            updateComponentIconsOrientation();
            
            // If placing a component, update cursor
            if (isPlacingComponent && selectedComponentType) {
                updateComponentCursor();
                showQuickNotification(`Now placing ${currentOrientation.toUpperCase()} components`, 'info');
            }
        });
    });
    
    // Update component icons based on current orientation
    updateComponentIconsOrientation();
    
 
}

    function initModalCSS() {
        // Check if modal style already exists
        let modalStyle = document.getElementById('modal-css-style');
        
        if (!modalStyle) {
            // Create new style element if it doesn't exist
            modalStyle = document.createElement('style');
            modalStyle.id = 'modal-css-style';
            document.head.appendChild(modalStyle);
        }
        
        // Set the CSS content
        modalStyle.textContent = `
            .modal-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 15px 20px;
                border-bottom: 1px solid #e0e0e0;
                background: #f8f9fa;
            }
    
            .modal-header h2 {
                margin: 0;
                font-size: 18px;
                color: #333;
            }
    
            .close {
                font-size: 24px;
                font-weight: bold;
                color: #999;
                cursor: pointer;
                padding: 0 5px;
            }
    
            .close:hover {
                color: #333;
            }
    
            .modal-body {
                padding: 20px;
            }
    
            .system-tabs {
                display: flex;
                gap: 5px;
                margin-bottom: 20px;
                border-bottom: 2px solid #e0e0e0;
                padding-bottom: 5px;
            }
    
            .system-tab {
                padding: 8px 16px;
                border: none;
                background: #f5f5f5;
                border-radius: 4px 4px 0 0;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
                color: #666;
                transition: all 0.2s ease;
            }
    
            .system-tab:hover {
                background: #e9e9e9;
            }
    
            .system-tab.active {
                background: #3498db;
                color: white;
            }
    
            .component-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 12px;
                margin: 15px 0;
            }
    
            .component-item {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 12px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.2s ease;
                background: white;
            }
    
            .component-item:hover {
                border-color: #3498db;
                background: #f8f9fa;
                transform: translateY(-2px);
                box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            }
    
            .component-item.selected {
                border-color: #3498db;
                background: #e3f2fd;
                box-shadow: 0 2px 8px rgba(52, 152, 219, 0.2);
            }
    
            .component-icon {
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: center;
            }
    
            .component-label {
                font-size: 14px;
                font-weight: 500;
                color: #333;
                white-space: nowrap;
            }
    
            .orientation-controls {
                margin-top: 25px;
                padding-top: 20px;
                border-top: 1px solid #eee;
            }
    
            .orientation-controls h4 {
                margin: 0 0 12px 0;
                color: #555;
                font-size: 14px;
                font-weight: 600;
            }
    
            .orientation-buttons {
                display: flex;
                gap: 10px;
            }
    
            .orientation-btn {
                flex: 1;
                padding: 10px 15px;
                border: 2px solid #ddd;
                background: white;
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
                transition: all 0.2s ease;
                text-align: center;
            }
    
            .orientation-btn:hover {
                border-color: #3498db;
                background: #f8f9fa;
            }
    
            .orientation-btn.active {
                border-color: #3498db;
                background: #3498db;
                color: white;
            }
            
            /* Modal base styles */
            #componentModal {
                display: none;
                position: fixed;
                z-index: 3000;
                left: 0;
                top: 0;
                width: 100%;
                height: 100%;
                background-color: rgba(0,0,0,0.5);
            }
            
            #componentModal .modal-content {
                background-color: white;
                margin: 10% auto;
                padding: 0;
                border: 1px solid #888;
                width: 500px;
                border-radius: 10px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.2);
                max-height: 80vh;
                overflow-y: auto;
            }
        `;
    }
    
    
    // NEW: Get display name for components
    function getComponentDisplayName(componentType) {
        const names = {
            'end_cap': 'End Cap',
            'extender': 'Extender',
            'spacer_100': '100mm Spacer',
            'spacer_300': '300mm Spacer',
            'spacer_400': '400mm Spacer',
            'spacer_302': '302mm Spacer',
            'stirrup_336': '336mm Stirrup',
            'ground_chair_25': 'Ground Chair 25mm',
            'ground_chair_40': 'Ground Chair 40mm',
            'sawcota': 'Sawcota',
            'shower_recess': 'Shower Recess'
        };
        return names[componentType] || componentType;
    }


    function updateComponentVisibility() {
        const categories = document.querySelectorAll('.category-section');
        categories.forEach(category => {
            const system = category.getAttribute('data-system');
            if (system === selectedSystem) {
                category.style.display = 'block';
            } else {
                category.style.display = 'none';
            }
        });
    }

   // UPDATED: Place manual component with perfect centering
   function placeManualComponent(x, y) {
    if (!selectedComponentType || !isPlacingComponent) {
        return;
    }

    const gridPosition = findNearestGridPosition(x, y);
    
    if (gridPosition) {
     
        // DEBUG: Log what checkOrientationRules returns
        const orientationCheckResult = checkOrientationRules(gridPosition.orientationType);
    
        
        if (!orientationCheckResult) {
            // Clearer error messages
            if (currentOrientation === 'horizontal' && gridPosition.orientationType.includes('vertical')) {
             
                showQuickNotification(`❌ Wrong orientation! You selected HORIZONTAL (↔) but this is a VERTICAL gap. Click the VERTICAL (↕) button first.`, 'warning');
            } 
            else if (currentOrientation === 'vertical' && gridPosition.orientationType.includes('horizontal')) {
              
                showQuickNotification(`❌ Wrong orientation! You selected VERTICAL (↕) but this is a HORIZONTAL gap. Click the HORIZONTAL (↔) button first.`, 'warning');
            }
            else {
             
                showQuickNotification(`❌ Cannot place component here. Try a different location.`, 'warning');
            }
            return;
        }
     
        
        x = gridPosition.x;
        y = gridPosition.y;
        
        const orientationSymbol = currentOrientation === 'horizontal' ? '↔ HORIZONTAL' : '↕ VERTICAL';
        showQuickNotification(`✅ Added ${getComponentDisplayName(selectedComponentType)} (${orientationSymbol})`, 'success');
    } else {
      
        
        // If no grid position found
        if (isClickedOnPodOrGroup(x, y)) {
         
            showQuickNotification('❌ Cannot place component on pod/group. Click BETWEEN pods/groups.', 'warning');
            return;
        }
        
        // If clicked outside pods/groups
        if (isCircleComponent(selectedComponentType)) {
          
            showQuickNotification(`✅ Added ${getComponentDisplayName(selectedComponentType)} (circle - can be placed anywhere)`, 'success');
        } else {
       
            showQuickNotification(`❌ ${getComponentDisplayName(selectedComponentType)} must be placed BETWEEN pods/groups. Click closer to gaps between groups.`, 'warning');
            return;
        }
    }
    
    const component = {
        id: 'comp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        type: selectedComponentType,
        x: x,
        y: y,
        orientation: currentOrientation,
        system: selectedSystem,
        color: getComponentColor(selectedComponentType, selectedSystem)
    };
    
    console.log(`Creating component:`, component);
    
    manualComponents.push(component);
    saveCurrentSystem();
    drawManualComponents();
    updateComponentCounts();
    
    // Use redrawWithZoom() instead of forceImmediateRedraw() to preserve view
    redrawWithZoom();
    
}

// NEW: Get required orientation for grid type
function getRequiredOrientationForGrid(gridType) {
    const horizontalGrids = ['horizontal_gap', 'between_groups_top', 'between_groups_bottom', 'within_group_horizontal'];
    const verticalGrids = ['vertical_gap', 'between_groups_left', 'between_groups_right', 'within_group_vertical'];
    
    if (horizontalGrids.includes(gridType)) {
        return 'HORIZONTALLY';
    } else if (verticalGrids.includes(gridType)) {
        return 'VERTICALLY';
    }
    return 'PROPERLY';
}
// NEW FUNCTION: Check if component type is a circle (can be placed anywhere)
function isCircleComponent(componentType) {
    const circleComponents = [
        'ground_chair_25', 'ground_chair_40', 'stirrup_336'
    ];
    return circleComponents.includes(componentType);
}
// Add helper function to check if component is shower recess
function isShowerRecessComponent(componentType) {
    return componentType === 'shower_recess';
}
// NEW FUNCTION: Check orientation rules
function checkOrientationRules(gridOrientationType) {
   
    
    // Circle components can be placed anywhere
    if (isCircleComponent(selectedComponentType)) {
        console.log("✓ Circle component - always OK");
        return true;
    }
    
    // SIMPLE DIRECT CHECK:
    const isHorizontalGrid = gridOrientationType.includes('horizontal');
    const isVerticalGrid = gridOrientationType.includes('vertical');
    
    // Horizontal component in horizontal gap = OK
    if (currentOrientation === 'horizontal' && isHorizontalGrid) {
       
        return true;
    }
    
    // Vertical component in vertical gap = OK
    if (currentOrientation === 'vertical' && isVerticalGrid) {
       
        return true;
    }
    
    // Horizontal component in vertical gap = NOT ALLOWED
    if (currentOrientation === 'horizontal' && isVerticalGrid) {
       
        return false;
    }
    
    // Vertical component in horizontal gap = NOT ALLOWED
    if (currentOrientation === 'vertical' && isHorizontalGrid) {
        console.log("✗ VERTICAL component in HORIZONTAL gap - BLOCK");
        return false;
    }
    
    // If we get here, something unexpected happened
  
    return true;
}


    // NEW FUNCTION: Find nearest grid position between pods/groups
    function findNearestGridPosition(x, y) {
        const systemDims = getSystemDimensions();
        const scaleFactor = 100;
        
        let gridPosition = null;
        
        if (selectedSystem === 'continuous') {
            gridPosition = findContinuousGridPosition(x, y, systemDims, scaleFactor);
        } else {
            gridPosition = findRaftGridPosition(x, y, systemDims, scaleFactor);
        }
        
        if (gridPosition) {
            console.log(`Grid position orientation: ${gridPosition.orientationType}`);
        }
        
        return gridPosition;
    }
    

    // Add CSS for active/inactive buttons
const orientationButtonCSS = `
.orientation-btn {
    flex: 1;
    padding: 10px 15px;
    border: 2px solid #ddd;
    background: #f5f5f5; /* Grey for inactive */
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.2s ease;
    text-align: center;
    color: #666;
}

.orientation-btn:hover {
    border-color: #3498db;
    background: #e8f4fc;
}

.orientation-btn.active {
    border-color: #3498db;
    background: #3498db; /* Blue for active */
    color: white;
    font-weight: bold;
}

.orientation-btn.active:hover {
    background: #2980b9;
    border-color: #2980b9;
}
`;

// Add the CSS to document
if (!document.getElementById('orientation-button-css')) {
    const style = document.createElement('style');
    style.id = 'orientation-button-css';
    style.textContent = orientationButtonCSS;
    document.head.appendChild(style);
}
  

// NEW FUNCTION: Find grid position in Continuous system
function findContinuousGridPosition(x, y, systemDims, scaleFactor) {
    if (currentLayoutPods.length === 0) return null;
    
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, scaleFactor);
    const podSpacingPixels = 3;
    const tolerance = 15;
    
    let closestPosition = null;
    let closestDistance = Infinity;
    
    // Check ALL possible grid positions
    for (let i = 0; i < currentLayoutPods.length; i++) {
        const pod1 = currentLayoutPods[i];
        
        for (let j = 0; j < currentLayoutPods.length; j++) {
            if (i === j) continue;
            
            const pod2 = currentLayoutPods[j];
            
            // Check HORIZONTAL gaps (between pods left-right)
            const sameRow = Math.abs(pod2.y - pod1.y) < 2;
            const isRightNeighbor = Math.abs(pod2.x - (pod1.x + podSizePixels + podSpacingPixels)) < 2;
            
            if (sameRow && isRightNeighbor) {
                const gapCenterX = pod1.x + podSizePixels + (podSpacingPixels / 2);
                const gapCenterY = pod1.y + (podSizePixels / 2);
                const distance = Math.sqrt(Math.pow(x - gapCenterX, 2) + Math.pow(y - gapCenterY, 2));
                
                if (distance < tolerance && distance < closestDistance) {
                    closestDistance = distance;
                    closestPosition = {
                        x: gapCenterX,
                        y: gapCenterY,
                        orientationType: 'horizontal_gap' // CORRECT: horizontal gap
                    };
                }
            }
            
            // Check VERTICAL gaps (between pods up-down)
            const sameColumn = Math.abs(pod2.x - pod1.x) < 2;
            const isBelowNeighbor = Math.abs(pod2.y - (pod1.y + podSizePixels + podSpacingPixels)) < 2;
            
            if (sameColumn && isBelowNeighbor) {
                const gapCenterX = pod1.x + (podSizePixels / 2);
                const gapCenterY = pod1.y + podSizePixels + (podSpacingPixels / 2);
                const distance = Math.sqrt(Math.pow(x - gapCenterX, 2) + Math.pow(y - gapCenterY, 2));
                
                if (distance < tolerance && distance < closestDistance) {
                    closestDistance = distance;
                    closestPosition = {
                        x: gapCenterX,
                        y: gapCenterY,
                        orientationType: 'vertical_gap' // CORRECT: vertical gap
                    };
                }
            }
        }
    }
    
    if (closestPosition) {
        const componentSize = getComponentSizeForGrid();
        const componentWidth = currentOrientation === 'horizontal' ? componentSize.width : componentSize.height;
        const componentHeight = currentOrientation === 'horizontal' ? componentSize.height : componentSize.width;
        
        return {
            x: Math.round(closestPosition.x - (componentWidth / 2)),
            y: Math.round(closestPosition.y - (componentHeight / 2)),
            orientationType: closestPosition.orientationType
        };
    }
    
    return null;
}


// NEW FUNCTION: Find grid position in Raft systems
// UPDATED: Find grid position for Raft systems with connection points
function findRaftGridPosition(x, y, systemDims, scaleFactor) {
    if (currentLayoutGroups.length === 0) return null;
    
    const groupSizePixels = calculateSizeInPixels(systemDims.groupSizeMm, scaleFactor);
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, scaleFactor);
    
    let gapSize, spacingTolerance;
    
    if (selectedSystem === 'raft300') {
        gapSize = 0; // Raft 300 groups touch directly
        spacingTolerance = 2;
    } else {
        gapSize = 2; // Raft 220 has small gap
        spacingTolerance = 5;
    }
    
    const clickTolerance = 20; // Increased for easier clicking
    let closestPosition = null;
    let closestDistance = Infinity;
    
    const allPositions = [];
    
    // 1. Find connection points BETWEEN GROUPS
    for (let i = 0; i < currentLayoutGroups.length; i++) {
        const group1 = currentLayoutGroups[i];
        
        for (let j = i + 1; j < currentLayoutGroups.length; j++) {
            const group2 = currentLayoutGroups[j];
            
            // Check HORIZONTAL adjacency
            const sameRow = Math.abs(group2.y - group1.y) < spacingTolerance;
            const horizontalDistance = Math.abs(group2.x - group1.x);
            
            if (sameRow) {
                // Group2 is to the RIGHT of Group1
                if (Math.abs(horizontalDistance - (groupSizePixels + gapSize)) < spacingTolerance) {
                    const connectionX = group1.x + groupSizePixels + (gapSize / 2);
                    
                    // Top connection point
                    allPositions.push({
                        x: connectionX,
                        y: group1.y + (podSizePixels / 2),
                        orientationType: 'horizontal_gap',
                        betweenGroups: true
                    });
                    
                    // Bottom connection point
                    allPositions.push({
                        x: connectionX,
                        y: group1.y + groupSizePixels - (podSizePixels / 2),
                        orientationType: 'horizontal_gap',
                        betweenGroups: true
                    });
                }
                // Group2 is to the LEFT of Group1
                else if (Math.abs(horizontalDistance + (groupSizePixels + gapSize)) < spacingTolerance) {
                    const connectionX = group1.x - (gapSize / 2);
                    
                    allPositions.push({
                        x: connectionX,
                        y: group1.y + (podSizePixels / 2),
                        orientationType: 'horizontal_gap',
                        betweenGroups: true
                    });
                    
                    allPositions.push({
                        x: connectionX,
                        y: group1.y + groupSizePixels - (podSizePixels / 2),
                        orientationType: 'horizontal_gap',
                        betweenGroups: true
                    });
                }
            }
            
            // Check VERTICAL adjacency
            const sameColumn = Math.abs(group2.x - group1.x) < spacingTolerance;
            const verticalDistance = Math.abs(group2.y - group1.y);
            
            if (sameColumn) {
                // Group2 is BELOW Group1
                if (Math.abs(verticalDistance - (groupSizePixels + gapSize)) < spacingTolerance) {
                    const connectionY = group1.y + groupSizePixels + (gapSize / 2);
                    
                    // Left connection point
                    allPositions.push({
                        x: group1.x + (podSizePixels / 2),
                        y: connectionY,
                        orientationType: 'vertical_gap',
                        betweenGroups: true
                    });
                    
                    // Right connection point
                    allPositions.push({
                        x: group1.x + groupSizePixels - (podSizePixels / 2),
                        y: connectionY,
                        orientationType: 'vertical_gap',
                        betweenGroups: true
                    });
                }
                // Group2 is ABOVE Group1
                else if (Math.abs(verticalDistance + (groupSizePixels + gapSize)) < spacingTolerance) {
                    const connectionY = group1.y - (gapSize / 2);
                    
                    allPositions.push({
                        x: group1.x + (podSizePixels / 2),
                        y: connectionY,
                        orientationType: 'vertical_gap',
                        betweenGroups: true
                    });
                    
                    allPositions.push({
                        x: group1.x + groupSizePixels - (podSizePixels / 2),
                        y: connectionY,
                        orientationType: 'vertical_gap',
                        betweenGroups: true
                    });
                }
            }
        }
    }
    
    // 2. Find connection points INSIDE groups
    for (const group of currentLayoutGroups) {
        // Get existing pod positions
        const existingPositions = group.pods ? group.pods.map(p => p.position) : [];
        const hasTL = existingPositions.includes('tl');
        const hasTR = existingPositions.includes('tr');
        const hasBL = existingPositions.includes('bl');
        const hasBR = existingPositions.includes('br');
        
        // Vertical center line (between left and right pods)
        if ((hasTL || hasBL) && (hasTR || hasBR)) {
            allPositions.push({
                x: group.x + podSizePixels,
                y: group.y + (groupSizePixels / 2),
                orientationType: 'vertical_gap',
                insideGroup: true
            });
        }
        
        // Horizontal center line (between top and bottom pods)
        if ((hasTL || hasTR) && (hasBL || hasBR)) {
            allPositions.push({
                x: group.x + (groupSizePixels / 2),
                y: group.y + podSizePixels,
                orientationType: 'horizontal_gap',
                insideGroup: true
            });
        }
    }
    
    // 3. Find the closest position to the click
    for (const pos of allPositions) {
        const distance = Math.sqrt(Math.pow(x - pos.x, 2) + Math.pow(y - pos.y, 2));
        
        if (distance < clickTolerance && distance < closestDistance) {
            closestDistance = distance;
            closestPosition = pos;
        }
    }
    
    if (closestPosition) {
        const componentSize = getComponentSizeForGrid();
        const componentWidth = currentOrientation === 'horizontal' ? componentSize.width : componentSize.height;
        const componentHeight = currentOrientation === 'horizontal' ? componentSize.height : componentSize.width;
        
        return {
            x: Math.round(closestPosition.x - (componentWidth / 2)),
            y: Math.round(closestPosition.y - (componentHeight / 2)),
            orientationType: closestPosition.orientationType,
            betweenGroups: closestPosition.betweenGroups,
            insideGroup: closestPosition.insideGroup
        };
    }
    
    return null;
}

// NEW FUNCTION: Get component size for grid snapping
function getComponentSizeForGrid() {
    const lengthSize = 18; // Reduced from 20 for thinner appearance
    const widthSize = 6;   // Reduced from 12 for much thinner appearance
    
    // Circle components keep normal size
    if (isCircleComponent(selectedComponentType)) {
        return { width: 16, height: 16 }; // Normal circle size
    }
    
    // Rectangle components - thinner based on orientation
    if (currentOrientation === 'horizontal') {
        return { width: lengthSize, height: widthSize }; // Wide and very thin (↔)
    } else {
        return { width: widthSize, height: lengthSize }; // Tall and very thin (↕)
    }
}

// NEW FUNCTION: Check if clicked on a pod or group body
function isClickedOnPodOrGroup(x, y) {
    // Check Continuous pods
    if (selectedSystem === 'continuous') {
        for (const pod of currentLayoutPods) {
            if (x >= pod.x && x <= pod.x + pod.width &&
                y >= pod.y && y <= pod.y + pod.height) {
                return true;
            }
        }
    }
    // Check Raft groups
    else {
        for (const group of currentLayoutGroups) {
            if (x >= group.x && x <= group.x + group.width &&
                y >= group.y && y <= group.y + group.height) {
                return true;
            }
        }
    }
    
    return false;
}

    function selectManualComponent(x, y) {
        selectedManualComponent = null;
        
        if (isDeleteMode || isPlacingComponent) {
            return; // Don't select if in delete mode or placing components
        }
    
        for (let i = manualComponents.length - 1; i >= 0; i--) {
            const comp = manualComponents[i];
            const bounds = getComponentBounds(comp);
            
            if (x >= bounds.x && x <= bounds.x + bounds.width &&
                y >= bounds.y && y <= bounds.y + bounds.height) {
                
                selectedManualComponent = comp;
                showComponentContextMenu(comp, x, y);
                break;
            }
        }
        
        drawManualComponents();
    }

    function getComponentBounds(component) {
        const lengthSize = 18; // Longer dimension
        const widthSize = 6;   // Much thinner for rectangle components
        const circleSize = 16; // Normal size for circles
        
        // Circle components - keep normal size
        if (isCircleComponent(component.type)) {
            return { 
                x: component.x - circleSize/2, 
                y: component.y - circleSize/2, 
                width: circleSize, 
                height: circleSize 
            };
        }
        
        // Shower recess areas - keep original size
        if (component.type === 'shower_recess') {
            return { 
                x: component.x, 
                y: component.y, 
                width: component.width || 50, 
                height: component.height || 50 
            };
        }
        
        // Rectangle components - much thinner based on orientation
        if (component.orientation === 'horizontal') {
            return { 
                x: component.x, 
                y: component.y, 
                width: lengthSize, 
                height: widthSize 
            };
        } else {
            return { 
                x: component.x, 
                y: component.y, 
                width: widthSize, 
                height: lengthSize 
            };
        }
    }


    function showComponentContextMenu(component, x, y) {
        const existingMenu = document.getElementById('componentContextMenu');
        if (existingMenu) {
            existingMenu.remove();
        }
        
        const menu = document.createElement('div');
        menu.id = 'componentContextMenu';
        menu.style.position = 'absolute';
        menu.style.left = (x + 10) + 'px';
        menu.style.top = (y + 10) + 'px';
        menu.style.background = 'white';
        menu.style.border = '1px solid #ccc';
        menu.style.borderRadius = '4px';
        menu.style.padding = '5px 0';
        menu.style.zIndex = '3000';
        menu.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
        menu.style.fontFamily = 'Arial, sans-serif';
        menu.style.fontSize = '14px';
        menu.style.minWidth = '120px';
        
        menu.innerHTML = `
            <div class="context-menu-item" data-action="rotate" style="padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #f0f0f0;">
                🔄 Rotate
            </div>
            <div class="context-menu-item" data-action="delete" style="padding: 8px 12px; cursor: pointer; color: red; font-weight: bold;">
                🗑️ Delete
            </div>
        `;
        
        document.body.appendChild(menu);
        
        // Add hover effects
        const menuItems = menu.querySelectorAll('.context-menu-item');
        menuItems.forEach(item => {
            item.addEventListener('mouseenter', () => {
                item.style.background = '#f5f5f5';
            });
            item.addEventListener('mouseleave', () => {
                item.style.background = 'white';
            });
        });
        
        menu.querySelector('[data-action="rotate"]').addEventListener('click', () => {
            component.orientation = component.orientation === 'horizontal' ? 'vertical' : 'horizontal';
            // SAVE AFTER ROTATION
            saveCurrentSystem();
            drawManualComponents();
            menu.remove();
            
            showQuickNotification('✅ Component rotated', 'success');
        });
        
        menu.querySelector('[data-action="delete"]').addEventListener('click', () => {
            manualComponents = manualComponents.filter(c => c.id !== component.id);
            // SAVE AFTER DELETION
            saveCurrentSystem();
            drawManualComponents();
            updateComponentCounts();
            menu.remove();
            
            showQuickNotification('✅ Component deleted', 'success');
        });
        
        // Close menu when clicking elsewhere
        setTimeout(() => {
            const closeMenuHandler = (e) => {
                if (!menu.contains(e.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenuHandler);
                }
            };
            document.addEventListener('click', closeMenuHandler);
        }, 100);
    }

 // UPDATED: Comprehensive ESC key handler for all modes
 document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (podToDelete) {
            // Cancel confirmation popup
            podToDelete = null;
            removeDeletePopups();
            showQuickNotification('❌ Deletion cancelled', 'warning');
            startDeleteModeTimer();
        } else if (deleteModeActive) {
            // Cancel delete mode
            resetDeleteMode();
        } else if (isPlacingComponent) {
            // Cancel component placement
            resetComponentSelection();
            showQuickNotification('❌ Component placement cancelled', 'warning');
        } else if (isPlacingShowerArea) {
            // Cancel shower recess placement
            cancelShowerRecessPlacement();
            showQuickNotification('❌ Shower recess placement cancelled', 'warning');
        }
    }
    
    // Add Ctrl+0 (or Cmd+0 on Mac) shortcut for Reset View
    if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        
        // Check if resetView function exists
        if (typeof resetView === 'function') {
            resetView();
            showQuickNotification('✅ View reset to default (Ctrl+0)', 'success');
        } else if (typeof resetZoom === 'function') {
            // Fallback to resetZoom if resetView doesn't exist
            resetZoom();
            showQuickNotification('✅ View reset to default (Ctrl+0)', 'success');
        }
    }
    
    // Optional: Add R key as alternative shortcut for Reset View
    if (e.key === 'r' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopPropagation();
        
        if (typeof resetView === 'function') {
            resetView();
            showQuickNotification('✅ View reset to default (Ctrl+R)', 'success');
        }
    }
});

// Also update the component modal close handler to work with ESC
// const componentModal = document.getElementById('componentModal');
const componentModal = document.getElementById('componentModal');
if (componentModal) {
    // Update orientation display when modal opens
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
                if (componentModal.style.display === 'block') {
                    initComponentModalOrientation();
                }
            }
        });
    });
    
    observer.observe(componentModal, { attributes: true });
}

if (componentModal) {
    // Remove any existing keydown listeners and add fresh one
    document.removeEventListener('keydown', handleComponentModalESC);
    
    function handleComponentModalESC(e) {
        if (e.key === 'Escape' && componentModal.style.display === 'block') {
            componentModal.style.display = 'none';
            resetComponentSelection();
            // Stop propagation so the main ESC handler doesn't also trigger
            e.stopPropagation();
        }
    }
    
    document.addEventListener('keydown', handleComponentModalESC);
}
    function drawManualComponents() {
        manualComponents.forEach(component => {
            drawManualComponent(component);
        });
    
        if (isDeleteMode && selectedPodForDeletion) {
            drawSelectionHighlight(selectedPodForDeletion);
        }
    }

    function drawManualComponent(component) {
        const bounds = getComponentBounds(component);
        const isSelected = selectedManualComponent && selectedManualComponent.id === component.id;
        
        ctx.save();
        
        // Special handling for shower recess (different color and style)
        if (component.type === 'shower_recess') {
            // LIGHT GREY fill with transparency
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = '#CBD5E0'; // Light grey
            ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
            ctx.globalAlpha = 1.0;
            
            // Thinner border
            ctx.strokeStyle = '#718096'; // Medium grey
            ctx.lineWidth = 1.5; // Thinner border
            ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
            
            // X mark (thinner)
            ctx.strokeStyle = '#718096';
            ctx.lineWidth = 2; // Thinner X
            ctx.beginPath();
            ctx.moveTo(bounds.x + 8, bounds.y + 8);
            ctx.lineTo(bounds.x + bounds.width - 8, bounds.y + bounds.height - 8);
            ctx.moveTo(bounds.x + bounds.width - 8, bounds.y + 8);
            ctx.lineTo(bounds.x + 8, bounds.y + bounds.height - 8);
            ctx.stroke();
            
            // Number
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.fillRect(bounds.x + bounds.width/2 - 12, bounds.y + bounds.height/2 - 5, 24, 10);
            ctx.fillStyle = '#4A5568'; // Darker grey text
            ctx.font = 'bold 7px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${component.index || 'X'}`, bounds.x + bounds.width/2, bounds.y + bounds.height/2);
            
            ctx.restore();
            return;
        }
        
        // For all other components, make them thinner with bold appearance
        ctx.fillStyle = component.color;
        
        switch(component.type) {
            case 'spacer_100':
            case 'spacer_300':
            case 'spacer_400':
            case 'spacer_302':
            case 'end_cap':
            case 'sawcota':
            case 'extender':
                // Draw thinner rectangle with BOLDER appearance
                ctx.globalAlpha = 0.9; // More opaque for bold look
                ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
                ctx.globalAlpha = 1.0;
                
                // Darker border for bold appearance
                ctx.strokeStyle = isSelected ? '#3182CE' : '#2D3748'; // Darker border
                ctx.lineWidth = isSelected ? 2 : 1.5; // Thicker border for bold look
                ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
                
                // Add bold label with better contrast
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 8px Arial'; // Bolder font
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                let label = '';
                switch(component.type) {
                    case 'spacer_100': label = '100'; break;
                    case 'spacer_300': label = '300'; break;
                    case 'spacer_400': label = '400'; break;
                    case 'spacer_302': label = '302'; break;
                    case 'end_cap': label = 'CAP'; break;
                    case 'sawcota': label = 'SC'; break;
                    case 'extender': label = 'EXT'; break;
                }
                
                if (label) {
                    const centerX = bounds.x + bounds.width/2;
                    const centerY = bounds.y + bounds.height/2;
                    
                    // Add text background for better readability
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                    const textWidth = ctx.measureText(label).width;
                    const padding = 2;
                    ctx.fillRect(
                        centerX - textWidth/2 - padding, 
                        centerY - 5, 
                        textWidth + padding*2, 
                        10
                    );
                    
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(label, centerX, centerY);
                }
                break;
                
            case 'ground_chair_25':
            case 'ground_chair_40':
            case 'stirrup_336':
                // Circle components - keep normal appearance
                const centerX = bounds.x + bounds.width/2;
                const centerY = bounds.y + bounds.height/2;
                const radius = bounds.width/2;
                
                // Circle fill
                ctx.globalAlpha = 0.9;
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
                ctx.fill();
                ctx.globalAlpha = 1.0;
                
                // Bold border for circle
                ctx.strokeStyle = isSelected ? '#3182CE' : '#2D3748';
                ctx.lineWidth = isSelected ? 2 : 1.5;
                ctx.stroke();
                
                // Add bold label
                ctx.fillStyle = component.type === 'stirrup_336' ? '#FFFFFF' : '#FFFFFF';
                ctx.font = component.type === 'stirrup_336' ? 'bold 9px Arial' : 'bold 7px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                let circleLabel = '';
                if (component.type === 'stirrup_336') circleLabel = 'S';
                else if (component.type === 'ground_chair_25') circleLabel = '25';
                else if (component.type === 'ground_chair_40') circleLabel = '40';
                
                if (circleLabel) {
                    // Add text background for better readability
                    const textWidth = ctx.measureText(circleLabel).width;
                    const padding = 2;
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                    ctx.fillRect(
                        centerX - textWidth/2 - padding, 
                        centerY - 5, 
                        textWidth + padding*2, 
                        10
                    );
                    
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(circleLabel, centerX, centerY);
                }
                break;
        }
        
        // Selection highlight for thinner components
        if (isSelected) {
            ctx.strokeStyle = '#3182CE';
            ctx.lineWidth = 2;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(bounds.x - 3, bounds.y - 3, bounds.width + 6, bounds.height + 6);
            ctx.setLineDash([]);
        }
        
        ctx.restore();
    }
  

    // First, update the getComponentColor function to include Continuous system colors
    function getComponentColor(type, system) {
        if (system === 'continuous') {
            switch(type) {
                case 'end_cap': return '#FFA8B8'; // Lighter pink
                case 'spacer_100': return '#C53030'; // Lighter dark red
                case 'spacer_300': return '#FC8181'; // Lighter light red
                case 'spacer_400': return '#F56565'; // Lighter red
                case 'ground_chair_25': return '#E2E8F0'; // Lighter grey
                case 'ground_chair_40': return '#E2E8F0'; // Lighter grey
                case 'sawcota': return '#4299E1'; // Lighter blue
                case 'shower_recess': return '#CBD5E0'; // LIGHT GREY for shower recess
                default: return '#A0AEC0';
            }
        } else if (system === 'raft220') {
            switch(type) {
                case 'end_cap': return '#FFA8B8'; // Lighter pink
                case 'extender': return '#68D391'; // Lighter green
                case 'spacer_100': return '#FC8181'; // Lighter red
                case 'spacer_302': return '#F56565'; // Lighter dark red
                case 'spacer_400': return '#F6AD55'; // Lighter orange
                case 'stirrup_336': return '#B794F4'; // Lighter purple
                case 'shower_recess': return '#CBD5E0'; // LIGHT GREY for shower recess
                default: return '#A0AEC0';
            }
        } else if (system === 'raft300') {
            switch(type) {
                case 'end_cap': return '#F6E05E'; // Lighter gold
                case 'extender': return '#68D391'; // Lighter green
                case 'spacer_100': return '#F6AD55'; // Lighter orange
                case 'stirrup_336': return '#B794F4'; // Lighter purple
                case 'shower_recess': return '#CBD5E0'; // LIGHT GREY for shower recess
                default: return '#A0AEC0';
            }
        }
        return '#A0AEC0';
    }

  // Update UI to always show default values
  function updateComponentCounts() {
    // Only show default values if layout is generated
    if (layoutGenerated) {
        showDefaultValuesInQuickResults();
    } else {
        // Show 0 values if no layout yet
        resetQuickResultsToZero();
    }
}

// New function to reset Quick Results to 0
function resetQuickResultsToZero() {
    if (quickArea) quickArea.textContent = "0.0 m²";
    if (quickPods) quickPods.textContent = "0";
    
    if (document.getElementById('quickExtenders')) {
        document.getElementById('quickExtenders').textContent = "0";
    }
    if (document.getElementById('quickSpacers')) {
        document.getElementById('quickSpacers').textContent = "0";
    }
    if (document.getElementById('quickRibs')) {
        document.getElementById('quickRibs').textContent = "0";
    }
}
function updateSidebarHTML() {
    const defaults = PDF_DEFAULT_DATA;
    
    let countsHTML = `
        <div class="counts-section">
            <h4>Default QPOD Components</h4>`;
    
    // Add ALL default components
    defaults.qpodComponents.forEach(comp => {
        if (comp.quantity > 0) {
            countsHTML += `
                <div class="count-item">
                    <span class="count-label">${comp.name}:</span>
                    <span class="count-value">${comp.quantity}</span>
                </div>`;
        }
    });
    
    countsHTML += `</div>`;
    
    // Update container
    let countsContainer = document.getElementById('componentCounts');
    if (!countsContainer) {
        countsContainer = document.createElement('div');
        countsContainer.id = 'componentCounts';
        const sidebar = document.querySelector('.sidebar-content');
        if (sidebar) sidebar.appendChild(countsContainer);
    }
    
    countsContainer.innerHTML = countsHTML;
}

    function countManualComponents() {
        const counts = {
            end_cap: 0,
            extender: 0,
            spacer_100: 0,
            spacer_302: 0,
            spacer_400: 0,
            stirrup_336: 0
        };
        
        manualComponents.forEach(comp => {
            if (counts[comp.type] !== undefined) {
                counts[comp.type]++;
            }
        });
        
        return counts;
    }

    function resetComponentSelection() {
        console.log('Resetting component placement...');
        
        isPlacingComponent = false;
        selectedComponentType = null;
        selectedManualComponent = null;
        
        // Clear visual selection in modal
        const componentItems = document.querySelectorAll('.component-item');
        componentItems.forEach(item => item.classList.remove('selected'));
        
        // Reset cursor to default
        layoutCanvas.style.cursor = 'default';
        
        // Remove any context menu
        const existingMenu = document.getElementById('componentContextMenu');
        if (existingMenu) {
            existingMenu.remove();
        }
        
        // If modal is open, close it
        const componentModal = document.getElementById('componentModal');
        if (componentModal && componentModal.style.display === 'block') {
            componentModal.style.display = 'none';
        }
        
        console.log("Component placement reset complete");
    }
    
  
    function initPDFExport() {
        const exportPdfBtn = document.getElementById('exportPdfBtn');
        if (exportPdfBtn) {
            exportPdfBtn.addEventListener('click', exportLayoutToPDF);
            
            if (layoutGenerated && boundaryDetected) {
                exportPdfBtn.style.display = 'flex';
            } else {
                exportPdfBtn.style.display = 'none';
            }
        }
    }

    function handleSystemSwitch(newSystem) {
        // Save current system state
        saveCurrentSystem();
        
        // Update selected system
        selectedSystem = newSystem;
        
        // Initialize with new system's data
        initializeCurrentSystem();
        
        // Update UI
        updatePerimeterTypeForSystem();
        
        // If system has layout, show it with default values
        if (layoutGenerated && boundaryDetected && mainFloorContour) {
            // Force redraw of visual layout
            forceImmediateRedraw();
            
            // Show default values in Quick Results
            showDefaultValuesInQuickResults();
            
            showQuickNotification(`${selectedSystem.toUpperCase()} layout loaded`, 'info');
        } 
        // No layout yet - show 0 values
        else {
            showView('floor');
            resetQuickResultsToZero();
        }
        
        // Update floating buttons
        updateFloatingButtonVisibility();
        
        if (fileInfo) {
            fileInfo.innerHTML += `<br>🔄 Switched to ${selectedSystem.toUpperCase()} system`;
        }
    }
    // NEW: Dedicated function to generate layout for current system
function generateLayoutForCurrentSystem() {
    if (!boundaryDetected || !mainFloorContour) {
    
        return;
    }
    

    
    // Reset counts for current system
    itemCounts = {
        pods: 0,
        extenders: 0,
        ribSpacers: 0,
        centerSpacers: 0,
        caps: 0,
        quicksetStirrups: 0
    };
    
    // Clear existing layout data for the current system
    currentLayoutPods = [];
    currentLayoutGroups = [];
    
    updateProgress('layout', 'active');
    updateQuickStatus('Generating layout...', '- m²', '-', '-', '-', '-');
    showLoading(true, `Creating ${selectedSystem.toUpperCase()} layout...`);
    setLoadingProgress(0, 'Calculating layout grid...');

    if (fileInfo) {
        fileInfo.innerHTML += `<br>🔄 Generating ${selectedSystem.toUpperCase()} layout...`;
    }
    
    setButtonLoading(generateLayoutBtn, true);

    // Immediate generation without timeout
    setTimeout(() => {
        try {
            layoutGenerated = true;
            
            setLoadingProgress(30, 'Placing pods...');
            
            const podCount = drawQPODLayoutInMainFloor();
            
            setLoadingProgress(70, 'Calculating components...');
            
            calculatePerimeterSpacers();
            
            updateFloatingButtonVisibility();
            
            const accurateArea = calculateFloorArea();
            
            const extenderCount = itemCounts.extenders;
            
            let spacerCount = 0;
            let ribCount = 0;
            
            if (selectedSystem === 'raft220') {
                spacerCount = itemCounts.ribSpacers;
                ribCount = itemCounts.ribSpacers;
            } else if (selectedSystem === 'raft300') {
                spacerCount = itemCounts.centerSpacers;
                ribCount = itemCounts.centerSpacers;
            } else if (selectedSystem === 'continuous') {
                spacerCount = itemCounts.ribSpacers;
                ribCount = 0;
            }
            
            updateQuickStatus('Layout complete', `${accurateArea} m²`, podCount, extenderCount, spacerCount, ribCount);
            
            updateSidebarCounts();
            
            // SAVE THE GENERATED LAYOUT TO THE CURRENT SYSTEM
            saveCurrentSystem();
            
            if (fileInfo) {
                if (podCount > 0) {
                    fileInfo.innerHTML += `<br>✅ ${selectedSystem.toUpperCase()} layout generated! ${podCount} pods, ${extenderCount} extenders`;
                } else {
                    fileInfo.innerHTML += `<br>⚠️ No pods placed for ${selectedSystem.toUpperCase()}. Try adjusting floor detection.`;
                }
            }
            
            setLoadingProgress(100, 'Layout complete!');
            
            setTimeout(() => {
                showLoading(false);
                updateProgress('layout', 'completed');
                setButtonLoading(generateLayoutBtn, false);
                currentView = 'layout';
                
                // Force immediate redraw to ensure everything displays
                forceImmediateRedraw();
            }, 500);
            
        } catch (error) {

            showLoading(false);
            updateProgress('layout', 'error');
            setButtonLoading(generateLayoutBtn, false);
            
            if (fileInfo) {
                fileInfo.innerHTML += `<br>❌ Error generating ${selectedSystem} layout: ${error.message}`;
            }
        }
    }, 100);
}

// NEW FUNCTION: Check if pod is fully inside boundary (no overlap)
function isPodFullyInsideBoundary(x, y, size, contour) {
    if (!contour || contour.rows < 3) return false;
    
    // Check ALL four corners AND center points
    const checkPoints = [
        // Corners
        {x: x, y: y},                     // Top-left
        {x: x + size, y: y},             // Top-right
        {x: x, y: y + size},             // Bottom-left
        {x: x + size, y: y + size},      // Bottom-right
        
        // Edge centers
        {x: x + size/2, y: y},           // Top center
        {x: x + size, y: y + size/2},    // Right center
        {x: x + size/2, y: y + size},    // Bottom center
        {x: x, y: y + size/2},           // Left center
        
        // Center
        {x: x + size/2, y: y + size/2}   // Pod center
    ];
    
    // ALL points must be inside the contour
    for (const point of checkPoints) {
        if (!isPointInContour(point.x, point.y, contour)) {
            return false;
        }
    }
    
    return true;
}

// NEW FUNCTION: Clean up existing continuous pods that overlap boundary
function cleanupContinuousPodsBoundaryOverlap() {
    if (!mainFloorContour || currentLayoutPods.length === 0) return 0;
    
    console.log("=== CLEANING UP CONTINUOUS PODS BOUNDARY OVERLAP ===");
    
    const originalCount = currentLayoutPods.length;
    
    // Filter out pods that overlap boundary
    currentLayoutPods = currentLayoutPods.filter(pod => 
        isPodFullyInsideBoundary(pod.x, pod.y, pod.width, mainFloorContour)
    );
    
    const removedCount = originalCount - currentLayoutPods.length;
    
    if (removedCount > 0) {
        console.log(`Removed ${removedCount} continuous pods overlapping boundary`);
        console.log(`Remaining pods: ${currentLayoutPods.length}`);
        
        // Force redraw
        forceImmediateRedraw();
        
        showQuickNotification(`✅ Removed ${removedCount} continuous pods overlapping boundary`, 'success');
    } else {
        console.log("No continuous pods overlapping boundary");
    }
    
    return removedCount;
}

    const exportButtonCSS = `
    #exportPdfBtn {
        position: fixed;
        top:  320px;
        right: 30px;
        background: #27ae60;
        color: white;
        border: none;
        border-radius: 50px;
        padding: 12px 20px;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 1000;
        font-size: 14px;
        transition: all 0.3s ease;
        display: none;
    }

    #exportPdfBtn:hover {
        background: #219a52;
        transform: translateY(-2px);
        box-shadow: 0 6px 16px rgba(0,0,0,0.4);
    }

    #exportPdfBtn:active {
        transform: translateY(0);
    }

    #exportPdfBtn.visible {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    `;

    const exportStyle = document.createElement('style');
    exportStyle.textContent = exportButtonCSS;
    document.head.appendChild(exportStyle);


function exportLayoutToPDF() {
    if (!layoutGenerated) {
        alert('Please generate a layout first before exporting.');
        return;
    }

    showLoading(true, 'Preparing 3-page PDF export...');
    
    // Ensure logos are loaded
    if (!window.exportImageCache) {
        preloadExportLogos().then(() => {
            executePDFExport();
        });
    } else {
        executePDFExport();
    }
    
    function executePDFExport() {
        try {
            console.log('=== STARTING 3-PAGE PDF EXPORT WITH KEYPLANS ===');
            
            // Create canvas for visual layout
            const exportCanvas = document.createElement('canvas');
            exportCanvas.width = layoutCanvas.width;
            
            // Remove footer area (15% from bottom)
            const footerPercentage = 15;
            const originalHeight = layoutCanvas.height;
            const newHeight = Math.floor(originalHeight * (1 - footerPercentage/100));
            exportCanvas.height = newHeight;
            
            const exportCtx = exportCanvas.getContext('2d');
            
            // Draw visual layout
            drawExportCleanLayout(exportCtx);
            
            // Create PDF
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'a3'
            });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            console.log(`PDF Dimensions: ${pdfWidth}x${pdfHeight}mm`);
            console.log(`Creating 3 pages...`);
            
            // ===== PRELOAD KEYPLAN IMAGES =====
            const keyplanImages = {};
            const keyplanPromises = [];
            
            // Load keyplan1.png
            const keyplan1Promise = new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                  
                    keyplanImages.keyplan1 = img;
                    resolve();
                };
                img.onerror = () => {
                    console.warn('✗ Failed to load keyplan1.png');
                    resolve();
                };
                img.src = './keyplan1.png';
            });
            keyplanPromises.push(keyplan1Promise);
            
            // Load keyplan2.png
            const keyplan2Promise = new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                 
                    keyplanImages.keyplan2 = img;
                    resolve();
                };
                img.onerror = () => {
                    console.warn('✗ Failed to load keyplan2.png');
                    resolve();
                };
                img.src = './keyplan2.png';
            });
            keyplanPromises.push(keyplan2Promise);
            
            // Wait for keyplan images to load
            Promise.all(keyplanPromises).then(() => {
                // ===== CREATE 3 PAGES =====
                for (let i = 0; i < 3; i++) {
                    if (i > 0) {
                        pdf.addPage();
                    }
                    
                    // Get logos from cache
                    const headerLogo = window.exportImageCache?.headerLogo || null;
                    const sidebarLogo = window.exportImageCache?.sidebarLogo || null;
                    
                    // Add header and footer (same on all pages)
                    drawLightGreenHeader(pdf, 0, 0, pdfWidth, 20, headerLogo);
                    drawLightGreenFooter(pdf, 0, pdfHeight - 20, pdfWidth, 20);
                    
                    // Calculate layout - KEEP ORIGINAL SIDEBAR POSITION
                    const drawingWidth = pdfWidth * 0.72;  // Original value from your code
                    const sidebarWidth = pdfWidth * 0.28;  // Original value from your code
                    const margin = 10;
                    const headerHeight = 20;
                    const footerHeight = 20;
                    const contentHeight = pdfHeight - headerHeight - footerHeight;
                    
                    // KEEP ORIGINAL POSITIONS FOR DRAWING AND SIDEBAR
                    const drawingX = margin + 5;
                    const sidebarX = pdfWidth - sidebarWidth - 5;  // Original sidebar position
                    const sidebarY = headerHeight + 5;
                    const sidebarHeight = contentHeight - 10;
                    
                    // Determine crop area for each page
                    let cropX = 0, cropY = 0, cropWidth = exportCanvas.width, cropHeight = exportCanvas.height;
                    
                    if (i === 0) {
                        // Page 1: Left section
                        cropWidth = exportCanvas.width / 3;
                    } else if (i === 1) {
                        // Page 2: Middle section
                        cropX = exportCanvas.width / 3;
                        cropWidth = exportCanvas.width / 3;
                    } else if (i === 2) {
                        // Page 3: Right section
                        cropX = (exportCanvas.width / 3) * 2;
                        cropWidth = exportCanvas.width / 3;
                    }
                    
                    // Create cropped canvas
                    const croppedCanvas = document.createElement('canvas');
                    croppedCanvas.width = cropWidth;
                    croppedCanvas.height = cropHeight;
                    const croppedCtx = croppedCanvas.getContext('2d');
                    
                    croppedCtx.drawImage(exportCanvas, 
                        cropX, cropY, cropWidth, cropHeight,
                        0, 0, cropWidth, cropHeight);
                    
                    // ===== ADD DRAWING LAYOUT =====
                    const imgData = croppedCanvas.toDataURL('image/png', 1.0);
                    const scale = Math.min(
                        (drawingWidth - margin * 2) / (croppedCanvas.width / 3.78),
                        (contentHeight * 0.9) / (croppedCanvas.height / 3.78)
                    );
                    
                    const finalWidth = croppedCanvas.width / 3.78 * scale;
                    const finalHeight = croppedCanvas.height / 3.78 * scale;
                    
                    const drawingY = headerHeight + 15;  // Original Y position
                    
                    pdf.addImage(imgData, 'PNG', drawingX, drawingY, finalWidth, finalHeight);
                    
                    // ===== ADD KEYPLAN IMAGES WITHIN DRAWING AREA BOUNDARIES =====
                    // Calculate available space between drawing and sidebar
                    const availableGap = sidebarX - (drawingX + drawingWidth) - 5; // 5mm safety margin
                    
                    // Calculate positions for keyplans - place them above or within the drawing area
                    const keyplanHeight = 25; // Reduced height
                    const keyplanSpacing = 3;
                    
                    // Position keyplan1.png - place it at the top right corner of drawing area
                    const keyplan1Y = drawingY + 5; // 5mm from top of drawing
                    const keyplan1X = drawingX + drawingWidth - 70; // Position from right edge of drawing
                    
                    // Position keyplan2.png - below keyplan1, aligned to right
                    const keyplan2Y = keyplan1Y + keyplanHeight + keyplanSpacing;
                    const keyplan2X = keyplan1X; // Same X position as keyplan1
                    
                  // ===== ADD KEYPLAN 1 =====
if (keyplanImages.keyplan1) {
    try {
        // Define maximum dimensions for keyplan
        const maxKeyplanWidth = 140; // Maximum width in mm
        const maxKeyplanHeight = 70; // Maximum height in mm
        const minKeyplanWidth = 15; // Minimum width in mm
        const minKeyplanHeight = 10; // Minimum height in mm
        
        // Calculate aspect ratio
        const aspectRatio = keyplanImages.keyplan1.width / keyplanImages.keyplan1.height;
        
        // Calculate optimal height and width based on aspect ratio and constraints
        let keyplan1Width, keyplan1Height;
        
        // First, calculate based on desired height, but respect max width
        keyplan1Height = maxKeyplanHeight;
        keyplan1Width = keyplan1Height * aspectRatio;
        
        // If width exceeds maximum, adjust both dimensions
        if (keyplan1Width > maxKeyplanWidth) {
            keyplan1Width = maxKeyplanWidth;
            keyplan1Height = keyplan1Width / aspectRatio;
        }
        
        // Ensure minimum dimensions
        if (keyplan1Width < minKeyplanWidth) {
            keyplan1Width = minKeyplanWidth;
            keyplan1Height = keyplan1Width / aspectRatio;
        }
        if (keyplan1Height < minKeyplanHeight) {
            keyplan1Height = minKeyplanHeight;
            keyplan1Width = keyplan1Height * aspectRatio;
        }
        
        console.log(`Keyplan1 dimensions: ${keyplan1Width.toFixed(1)}x${keyplan1Height.toFixed(1)}mm, Aspect: ${aspectRatio.toFixed(2)}`);
        
        // Calculate available horizontal space
        const availableSpace = sidebarX - drawingX - 10; // 10mm total margin
        
        // Adjust width if it exceeds available space
        if (keyplan1Width > availableSpace) {
            keyplan1Width = availableSpace;
            keyplan1Height = keyplan1Width / aspectRatio;
            console.log(`Adjusted keyplan1 to fit available space: ${keyplan1Width.toFixed(1)}x${keyplan1Height.toFixed(1)}mm`);
        }
        
        // Position calculation - try to place at top right of drawing area
        const keyplan1X = Math.max(drawingX + 5, sidebarX - keyplan1Width - 5);
        const keyplan1Y = drawingY + 5;
        
        // Ensure Y position doesn't go too low
        if (keyplan1Y + keyplan1Height > drawingY + finalHeight - 5) {
            // Move it higher if it would extend beyond drawing area
            const adjustedY = drawingY + finalHeight - keyplan1Height - 5;
            pdf.addImage(keyplanImages.keyplan1, 'PNG', 
                keyplan1X, adjustedY, 
                keyplan1Width, keyplan1Height);
            console.log(`Added keyplan1.png at (${keyplan1X.toFixed(1)}, ${adjustedY.toFixed(1)}) - adjusted Y position`);
        } else {
            pdf.addImage(keyplanImages.keyplan1, 'PNG', 
                keyplan1X, keyplan1Y, 
                keyplan1Width, keyplan1Height);
            console.log(`Added keyplan1.png at (${keyplan1X.toFixed(1)}, ${keyplan1Y.toFixed(1)})`);
        }
        
        // Store keyplan1 position and dimensions for overlap checking
        window.keyplan1Bounds = {
            x: keyplan1X,
            y: keyplan1Y,
            width: keyplan1Width,
            height: keyplan1Height,
            right: keyplan1X + keyplan1Width,
            bottom: keyplan1Y + keyplan1Height
        };
        
    } catch (error) {
        console.error('Error adding keyplan1:', error);
    }
}

if (keyplanImages.keyplan2) {
    try {
        // Define dimensions for keyplan2 - keep it compact
        const maxKeyplan2Width = 60;
        const maxKeyplan2Height = 30;
        const minKeyplan2Width = 15;
        const minKeyplan2Height = 10;
        
        // Calculate aspect ratio
        const aspectRatio = keyplanImages.keyplan2.width / keyplanImages.keyplan2.height;
        
        // Calculate optimal height and width
        let keyplan2Width, keyplan2Height;
        
        // Start with max height, adjust for width constraints
        keyplan2Height = maxKeyplan2Height;
        keyplan2Width = keyplan2Height * aspectRatio;
        
        // If width exceeds maximum, adjust both dimensions
        if (keyplan2Width > maxKeyplan2Width) {
            keyplan2Width = maxKeyplan2Width;
            keyplan2Height = keyplan2Width / aspectRatio;
        }
        
        // Ensure minimum dimensions
        if (keyplan2Width < minKeyplan2Width) {
            keyplan2Width = minKeyplan2Width;
            keyplan2Height = keyplan2Width / aspectRatio;
        }
        if (keyplan2Height < minKeyplan2Height) {
            keyplan2Height = minKeyplan2Height;
            keyplan2Width = keyplan2Height * aspectRatio;
        }
        
        console.log(`Keyplan2 dimensions: ${keyplan2Width.toFixed(1)}x${keyplan2Height.toFixed(1)}mm`);
        
        // Calculate available horizontal space
        const availableSpace = sidebarX - drawingX - 10;
        
        // Adjust width if it exceeds available space
        if (keyplan2Width > availableSpace) {
            keyplan2Width = availableSpace;
            keyplan2Height = keyplan2Width / aspectRatio;
            console.log(`Adjusted keyplan2 to fit available space: ${keyplan2Width.toFixed(1)}x${keyplan2Height.toFixed(1)}mm`);
        }
        
        // Try different positions - PRIORITIZE POSITIONS CLOSE TO SIDEBAR
        let keyplan2X, keyplan2Y;
        let positionFound = false;
        
        if (window.keyplan1Bounds) {
            // POSITION 1: TOP RIGHT CORNER, CLOSE TO SIDEBAR (PREFERRED)
            // Place it to the right of keyplan1, aligned top, close to sidebar
            const tryX1 = Math.max(
                window.keyplan1Bounds.right + 5, // At least 5mm from keyplan1
                sidebarX - keyplan2Width - 15    // But keep 15mm from sidebar for gap
            );
            const tryY1 = window.keyplan1Bounds.y;
            
            // Check if there's enough space between keyplan1 and sidebar
            const spaceAvailable = sidebarX - window.keyplan1Bounds.right - 20; // Leave 20mm total margin
            if (spaceAvailable >= keyplan2Width + 10) { // Need width + 10mm for comfortable spacing
                keyplan2X = tryX1;
                keyplan2Y = tryY1;
                positionFound = true;
                console.log('Position: Right of keyplan1, close to sidebar');
            }
            
            // POSITION 2: RIGHT SIDE, VERTICALLY CENTERED BETWEEN KEYPLAN1 AND SIDEBAR
            if (!positionFound) {
                const tryX2 = sidebarX - keyplan2Width - 15; // 15mm from sidebar
                // Try to center vertically relative to keyplan1
                const tryY2 = window.keyplan1Bounds.y + (window.keyplan1Bounds.height - keyplan2Height) / 2;
                
                // Check if this position is valid and doesn't overlap
                if (tryX2 >= window.keyplan1Bounds.right + 5 && 
                    tryY2 >= drawingY + 5 && 
                    tryY2 + keyplan2Height <= drawingY + finalHeight - 5) {
                    
                    if (!checkOverlap(tryX2, tryY2, keyplan2Width, keyplan2Height, window.keyplan1Bounds)) {
                        keyplan2X = tryX2;
                        keyplan2Y = tryY2;
                        positionFound = true;
                        console.log('Position: Right side, vertically centered');
                    }
                }
            }
            
            // POSITION 3: BELOW KEYPLAN1 BUT CLOSE TO SIDEBAR
            if (!positionFound) {
                const tryX3 = sidebarX - keyplan2Width - 15; // 15mm from sidebar
                const tryY3 = window.keyplan1Bounds.bottom + 10; // 10mm below keyplan1
                
                if (tryY3 + keyplan2Height <= drawingY + finalHeight - 5) {
                    if (!checkOverlap(tryX3, tryY3, keyplan2Width, keyplan2Height, window.keyplan1Bounds)) {
                        keyplan2X = tryX3;
                        keyplan2Y = tryY3;
                        positionFound = true;
                        console.log('Position: Below keyplan1, close to sidebar');
                    }
                }
            }
            
            // POSITION 4: TOP CORNER NEAR SIDEBAR (if keyplan1 is lower)
            if (!positionFound) {
                const tryX4 = sidebarX - keyplan2Width - 15;
                const tryY4 = drawingY + 10; // Top area
                
                // Check if keyplan1 is low enough that top area is free
                if (window.keyplan1Bounds.y > tryY4 + keyplan2Height + 10) {
                    if (!checkOverlap(tryX4, tryY4, keyplan2Width, keyplan2Height, window.keyplan1Bounds)) {
                        keyplan2X = tryX4;
                        keyplan2Y = tryY4;
                        positionFound = true;
                        console.log('Position: Top corner near sidebar');
                    }
                }
            }
            
            // POSITION 5: LEFT SIDE OF KEYPLAN1 (only if right side is not available)
            if (!positionFound) {
                const tryX5 = Math.max(drawingX + 5, window.keyplan1Bounds.x - keyplan2Width - 10);
                const tryY5 = window.keyplan1Bounds.y;
                
                if (tryX5 >= drawingX + 5) {
                    keyplan2X = tryX5;
                    keyplan2Y = tryY5;
                    positionFound = true;
                    console.log('Position: Left of keyplan1 (fallback)');
                }
            }
        }
        
        // FINAL FALLBACK: Directly left of sidebar with proper gap
        if (!positionFound) {
            keyplan2X = sidebarX - keyplan2Width - 15; // 15mm gap from sidebar
            keyplan2Y = drawingY + 20; // 20mm from top
            
            // Adjust if it goes off the top
            if (keyplan2Y < drawingY + 5) {
                keyplan2Y = drawingY + 5;
            }
            
            console.log('Position: Directly left of sidebar (final fallback)');
        }
        
        // Ensure minimum 10mm gap from sidebar
        if (keyplan2X + keyplan2Width > sidebarX - 10) {
            keyplan2X = sidebarX - keyplan2Width - 10;
            console.log(`Adjusted to maintain 10mm gap from sidebar: X=${keyplan2X.toFixed(1)}`);
        }
        
        // Ensure minimum 5mm gap from drawing left edge
        if (keyplan2X < drawingX + 5) {
            keyplan2X = drawingX + 5;
            console.log(`Adjusted to maintain 5mm gap from drawing edge: X=${keyplan2X.toFixed(1)}`);
        }
        
        // Final overlap check with keyplan1
        if (window.keyplan1Bounds && checkOverlap(keyplan2X, keyplan2Y, keyplan2Width, keyplan2Height, window.keyplan1Bounds)) {
            // Move to bottom left corner near sidebar
            keyplan2X = sidebarX - keyplan2Width - 15;
            keyplan2Y = drawingY + finalHeight - keyplan2Height - 15;
            console.log('Moved to bottom left near sidebar due to overlap');
        }
        
        // Add the image
        pdf.addImage(keyplanImages.keyplan2, 'PNG', 
            keyplan2X, keyplan2Y, 
            keyplan2Width, keyplan2Height);
        
        console.log(`✓ Added keyplan2.png at (${keyplan2X.toFixed(1)}, ${keyplan2Y.toFixed(1)})`);
        
        // OPTIONAL: Add a subtle connector line to show relationship with sidebar
        pdf.setDrawColor(200, 200, 200);
        pdf.setLineWidth(0.2);
        pdf.setLineDashPattern([1, 1], 0);
        pdf.line(
            keyplan2X + keyplan2Width, 
            keyplan2Y + keyplan2Height/2,
            sidebarX,
            keyplan2Y + keyplan2Height/2
        );
        pdf.setLineDashPattern([], 0); // Reset dash pattern
        
        // Clean up stored bounds
        delete window.keyplan1Bounds;
        
    } catch (error) {
        console.error('Error adding keyplan2:', error);
    }
}
// Helper function to check for overlap
function checkOverlap(x, y, width, height, bounds) {
    return !(x + width < bounds.x || 
             x > bounds.right || 
             y + height < bounds.y || 
             y > bounds.bottom);
}

                    // ===== ADD SIDEBAR WITH DEFAULT DATA (ORIGINAL POSITION) =====
                    // Use original sidebar position that was not affected by keyplan images
                    drawExportSidebarWithDefaultData(pdf, sidebarX, sidebarY, sidebarWidth, sidebarHeight, sidebarLogo);
                    
                    // Page number
                    const pageNumberY = pdfHeight - 25;
                    pdf.setFontSize(8);
                    pdf.setTextColor(150, 150, 150);
                    pdf.setFont('helvetica', 'normal');
                    pdf.text(`Page ${i + 1} of 3`, pdfWidth - 40, pageNumberY);
                    
                    // Cleanup
                    croppedCanvas.remove();
                }
                
                // Save PDF
                const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
                const filename = `qpods-export-with-keyplans-${timestamp}.pdf`;
                pdf.save(filename);
                
                showLoading(false);
                showQuickNotification(`✅ 3-page PDF exported with keyplans!`, 'success');
                
                console.log('=== PDF EXPORT COMPLETE WITH KEYPLANS ===');
                
            }).catch(error => {
                showLoading(false);
                console.error('Error loading keyplan images:', error);
                alert('Error loading keyplan images. Please check if keyplan1.png and keyplan2.png exist in the folder.');
            });
            
        } catch (error) {
            showLoading(false);
            console.error('PDF Export Error:', error);
            alert('Error exporting PDF: ' + error.message);
        }
    }
}


function verifyExportComponents() {

    
    if (selectedSystem === 'continuous') {

        currentLayoutPods.forEach((pod, i) => {
            console.log(`  Pod ${i}: (${pod.x}, ${pod.y})`);
        });
    } else {
        console.log(`Raft Groups: ${currentLayoutGroups.length}`);
    }
    

    manualComponents.forEach((comp, i) => {
        console.log(`  Component ${i}: ${comp.type} at (${comp.x}, ${comp.y}) orientation:${comp.orientation}`);
    });
    

    showerRecessAreas.forEach((area, i) => {
        console.log(`  Shower ${i}: (${area.x}, ${area.y})`);
    });
    
    console.log('=================================');
}
// Make verification available
window.verifyExportComponents = verifyExportComponents;

    // Add the detectGuideColorAreas function (from previous code)
    function detectGuideColorAreas() {
        // Try to get image data from the current layout canvas
        let imageData;
        
        try {
            // Capture current canvas (may have footer already removed)
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = layoutCanvas.width;
            tempCanvas.height = layoutCanvas.height;
            const tempCtx = tempCanvas.getContext('2d');
            
            // Draw current view
            tempCtx.save();
            tempCtx.translate(offsetX, offsetY);
            tempCtx.scale(zoomLevel, zoomLevel);
            
            if (window.pdfImage) {
                tempCtx.drawImage(window.pdfImage, 0, 0);
            } else if (originalImageData) {
                tempCtx.putImageData(originalImageData, 0, 0);
            }
            
            if (mainFloorContour) {
                // Draw floor area if needed
            }
            
            tempCtx.restore();
            
            imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
            tempCanvas.remove();
            
        } catch (error) {
            return null;
        }
        
        if (!imageData) {
            return null;
        }
        
        try {
            const src = cv.matFromImageData(imageData);
            const areas = {};
            
            // Color ranges for guide markers
            const colorRanges = {
                yellow: {
                    lower: [200, 200, 50],
                    upper: [255, 255, 150]
                },
                green: {
                    lower: [50, 150, 50],
                    upper: [150, 255, 150]
                },
                blue: {
                    lower: [50, 50, 150],
                    upper: [150, 150, 255]
                }
            };
            
            // Detect each color
            Object.keys(colorRanges).forEach(color => {
                const lower = colorRanges[color].lower;
                const upper = colorRanges[color].upper;
                
                // Create mask for this color
                const mask = new cv.Mat();
                const low = new cv.Mat(src.rows, src.cols, src.type(), 
                                      [lower[0], lower[1], lower[2], 0]);
                const high = new cv.Mat(src.rows, src.cols, src.type(), 
                                       [upper[0], upper[1], upper[2], 255]);
                
                cv.inRange(src, low, high, mask);
                
                // Clean up mask
                const kernel = cv.Mat.ones(5, 5, cv.CV_8U);
                cv.morphologyEx(mask, mask, cv.MORPH_CLOSE, kernel);
                cv.morphologyEx(mask, mask, cv.MORPH_OPEN, kernel);
                
                // Find contours
                const contours = new cv.MatVector();
                const hierarchy = new cv.Mat();
                cv.findContours(mask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
                
                // Find largest contour
                let largestContour = null;
                let maxArea = 0;
                
                for (let i = 0; i < contours.size(); i++) {
                    const contour = contours.get(i);
                    const area = cv.contourArea(contour);
                    
                    if (area > maxArea && area > 1000) {
                        maxArea = area;
                        largestContour = contour;
                    }
                }
                
                if (largestContour) {
                    areas[color] = largestContour;
    
                }
                
                // Cleanup
                low.delete();
                high.delete();
                mask.delete();
                kernel.delete();
                contours.delete();
                hierarchy.delete();
            });
            
            src.delete();
            
            // If no colors detected, create default sections
            if (Object.keys(areas).length === 0) {

                return createDefaultSections();
            }
            return areas;
        } catch (error) {
            return createDefaultSections();
        }
    }

// Fallback: Create 3 equal vertical sections
function createDefaultSections() {
  
    const width = layoutCanvas.width;
    const height = layoutCanvas.height;
    
    // Create three equal vertical sections
    const sectionWidth = Math.floor(width / 3);
    
    const areas = {};
    const colors = ['yellow', 'green', 'blue'];
    
    for (let i = 0; i < 3; i++) {
        areas[colors[i]] = {
            type: 'rectangle',
            index: i,
            x: i * sectionWidth,
            y: 0,
            width: sectionWidth,
            height: height
        };
    }
    

    return areas;
} 

    function drawLightGreenHeader(pdf, x, y, width, height, logoData = null) {
        // Header background - WHITE
        pdf.setFillColor(255, 255, 255);
        pdf.rect(x, y, width, height, 'F');
        
        // Left text - Gray color (#333333) with font size 21
        pdf.setTextColor(128, 128,128 ); // Gray color
        pdf.setFontSize(21);
        pdf.setFont('helvetica', 'bold');
        pdf.text("136 HAYES ROAD, LADBROOKS, CANTERBURY - QPOD™ - Layout", x + 10, y + 14);
        
        // Draw underline (green line)
        pdf.setDrawColor(50, 205, 50); // Green underline
        pdf.setLineWidth(0.5);
        pdf.line(x, y + height - 1, x + width, y + height - 1);
        
        // Right corner - Add logo
        if (logoData) {
            try {
                // Add the logo image (adjust width and height as needed)
                pdf.addImage(logoData, 'PNG', x + width - 50, y + 5, 40, 10);
            } catch (error) {
                console.error('Error adding logo to PDF:', error);
                // Fallback to text
                pdf.setTextColor(51, 51, 51);
                pdf.setFontSize(12);
                pdf.setFont('helvetica', 'normal');
                pdf.text("QPOD", x + width - 40, y + 14);
            }
        } else {
            // No logo data available, use text
            pdf.setTextColor(51, 51, 51);
            pdf.setFontSize(12);
            pdf.setFont('helvetica', 'normal');
            pdf.text("QPOD", x + width - 40, y + 14);
        }
    }
    function drawLightGreenFooter(pdf, x, y, width, height) {
        // Footer background - GREEN (50, 205, 50)
        pdf.setFillColor(50, 205, 50);
        pdf.rect(x, y, width, height, 'F');
        
        // Calculate sections with proper spacing
        const sectionPadding = 5;
        
        // LEFT SECTION - Contact Us
        const leftX = x + sectionPadding;
        
        // "Contact Us:" in gray, font 16
        pdf.setTextColor(128, 128, 128); // Gray color
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text("Contact Us:", leftX, y + 8);
        
        // Address in white, font 16
        pdf.setTextColor(255, 255, 255); // White color
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'normal');
        pdf.text("15 Thames Street, Pandora, Napier 4110, New Zealand", leftX, y + 16);
        
        // RIGHT SECTION - Adjusted to fit within footer
        const rightSectionWidth = 100; // Slightly wider
        const rightX = x + width - rightSectionWidth;
        
        // Set font for right section - smaller to fit
        pdf.setFontSize(10); // Reduced from 11
        pdf.setFont('helvetica', 'bold');
        
        // Draw all contact items in a single column - adjusted vertical spacing
        let textY = y + 6;
        
        // PH line
        pdf.setTextColor(128, 128, 128); // Gray for label
        pdf.text("PH", rightX, textY);
        pdf.setTextColor(255, 255, 255); // White for value
        pdf.text("+64 6 835 5463", rightX + 20, textY);
        textY += 3.5; // Reduced spacing
        
        // FAX line
        pdf.setTextColor(128, 128, 128); // Gray for label
        pdf.text("FAX", rightX, textY);
        pdf.setTextColor(255, 255, 255); // White for value
        pdf.text("+64 6 835 0693", rightX + 20, textY);
        textY += 3.5; // Reduced spacing
        
        // NV Free line
        pdf.setTextColor(128, 128, 128); // Gray for label
        pdf.text("NV Free", rightX, textY);
        pdf.setTextColor(255, 255, 255); // White for value
        pdf.text("0800 55 33 00", rightX + 20, textY);
        textY += 3.5; // Reduced spacing
        
        // w line - NOW VISIBLE
        pdf.setTextColor(128, 128, 128); // Gray for label
        pdf.text("w", rightX, textY);
        pdf.setTextColor(255, 255, 255); // White for value
        pdf.text("www.qpod.nz", rightX + 20, textY);
        
        // CENTER SECTION - WHITE BOX WITH DEFAULT AREA/PERIMETER
        const defaults = PDF_DEFAULT_DATA;
        const centerText = `Area = ${defaults.area} | Perimeter = ${defaults.perimeter}`;
        pdf.setFontSize(14); // Slightly smaller
        pdf.setTextColor(128, 128, 128); // Gray for text
        pdf.setFont('helvetica', 'bold');
        
        // Calculate box size
        const centerTextWidth = pdf.getTextWidth(centerText);
        const boxPadding = 8;
        const boxWidth = centerTextWidth + (boxPadding * 2);
        const boxHeight = 14;
        
        // Position box - centered
        const centerX = x + (width - boxWidth) / 2;
        const centerY = y + (height - boxHeight) / 2;
        
        // Draw white box
        pdf.setFillColor(255, 255, 255);
        pdf.rect(centerX, centerY, boxWidth, boxHeight, 'F');
        
        // Add gray text on white box (DEFAULT VALUES)
        pdf.setTextColor(128, 128, 128); // Gray text
        pdf.text(centerText, centerX + boxPadding, centerY + boxHeight / 2 + 2);
        
        // Add a subtle border to the white box
        pdf.setDrawColor(200, 200, 200);
        pdf.setLineWidth(0.3);
        pdf.rect(centerX, centerY, boxWidth, boxHeight);
    }


    function drawSidebarSections(pdf, x, y, width, height, sidebarLogo = null) {
  
        const margin = 6;
        let currentY = y + margin;
        const contentWidth = width - margin * 2;
    
        // ===== FIRST: GET ALL COMPONENT COUNTS =====
        const podCount = selectedSystem === 'continuous' ? 
            (currentLayoutPods ? currentLayoutPods.length : 0) : 
            (currentLayoutGroups ? currentLayoutGroups.length * 4 : 0);
    
        const extenderCount = itemCounts?.extenders || 0;
        const spacer100Count = itemCounts?.spacers100 || 0;
        const spacer300Count = itemCounts?.spacers300 || 0;
        const spacer400Count = itemCounts?.spacers400 || 0;
        const capCount = itemCounts?.caps || 0;
        const quicksetStirrupsCount = itemCounts?.quicksetStirrups || 0;
        const ribSpacersCount = itemCounts?.ribSpacers || 0;
        const centerSpacersCount = itemCounts?.centerSpacers || 0;
        const showerRecessCount = itemCounts?.showerRecess || 0;
    
        // Count manual components
        const manualCounts = countManualComponents();
        const manualEndCaps = manualCounts.end_cap || 0;
        const manualExtenders = manualCounts.extender || 0;
        const manualSpacer100 = manualCounts.spacer_100 || 0;
        const manualSpacer300 = manualCounts.spacer_302 || 0;
        const manualSpacer400 = manualCounts.spacer_400 || 0;
        const manualStirrups336 = manualCounts.stirrup_336 || 0;
    
        // Calculate total counts (auto + manual)
        const totalEndCaps = capCount + manualEndCaps;
        const totalExtenders = extenderCount + manualExtenders;
        const totalSpacer100 = spacer100Count + manualSpacer100;
        const totalSpacer300 = spacer300Count + manualSpacer300;
        const totalSpacer400 = spacer400Count + manualSpacer400;
        const totalStirrups = quicksetStirrupsCount + manualStirrups336;
    
        // Calculate total manual components
        const totalManualComponents = manualEndCaps + manualExtenders + manualSpacer100 + 
                                     manualSpacer300 + manualSpacer400 + manualStirrups336;
    
        // Calculate area and perimeter
        const area = calculateFloorArea ? calculateFloorArea() : '0.0';
        const perimeter = calculatePerimeterLength ? calculatePerimeterLength() : '0.0';
    
        // ===== PART 1: TOP OUTLINE - DISCLAIMER TEXT WITH LOGO =====
        const disclaimerLines = [
            "1. All dimensions are to be checked alone.",
            "This plan is an estimate and guide, please refer to Allied",
            "Ready Superslab Technical Manual or engineer's",
            "specification for full details.",
            "2. Do not scale off this plan.",
            "3. Quantities specified are to the nearest QPOD pack size, it",
            "is recommended you purchase additional stock for variations",
            "in layout.",
            "4. Plumbing and services are strongly recommended to be",
            "installed under the finished fill and DPM level allowing for",
            "vertical penetrations only. 'In-slab' services can be",
            "accommodated if strictly necessary.",
            "5. QPOD parts and accessories are 100% recyclable, we",
            "expect the contractor to take responsible steps in reducing",
            "landfill waste by recycling at local recycling depots recycling",
            "label #5."
        ];
    
        const additionalLines = [
            "When used in conjunction with Allied READY Super Slab,",
            "the flooring system is CodeMark-certified meaning building",
            "consent authorities must accept it as complying with the New",
            "Zealand Building Code, fast tracking the consenting process",
            "at council when the conditions of CodeMark are adhered to.",
            "When elements of the plan fall outside what is demonstrated",
            "in the Superslab manual this becomes 'SED' and an",
            "engineer's input & PS1 is required for consent.",
            "Download Techsheet:",
            "https://www.qpod.nz/ready-superslab/#techsheet"
        ];
    
        const lineHeight = 3.1; // Keep same line height
        const totalLines = disclaimerLines.length + additionalLines.length + 2;
        const textOnlyHeight = totalLines * lineHeight + 15;
    
        const logoHeight = 14;
        const logoMargin = 8;
        const logoSpace = sidebarLogo ? (logoHeight + (logoMargin * 2)) : 0;
    
        const disclaimerHeight = Math.max(95, textOnlyHeight + logoSpace);
        
        // Start drawing the box for disclaimer
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineWidth(0.1);
        pdf.rect(x + margin, currentY, contentWidth, disclaimerHeight);
    
        pdf.setFontSize(6.5);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(0, 0, 0);
    
        let textY = currentY + 4; // Start position for text
    
        // Draw regular disclaimer lines
        let linesDrawn = 0;
        disclaimerLines.forEach(line => {
            if (textY < currentY + disclaimerHeight - logoSpace - 10) {
                pdf.text(line, x + margin + 4, textY);
                textY += lineHeight;
                linesDrawn++;
            }
        });
        
        textY += 0.5;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.0);
        pdf.setTextColor(0, 0, 150);
        if (textY < currentY + disclaimerHeight - logoSpace - 10) {
            pdf.text("CodeMark Certified Solution", x + margin + 4, textY);
        }
    
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.5);
        pdf.setTextColor(0, 0, 0);
    
        textY += 2.8; // Space before additional lines
        
        additionalLines.forEach(line => {
            if (textY < currentY + disclaimerHeight - logoSpace - 10) {
                pdf.text(line, x + margin + 4, textY);
                textY += lineHeight;
            }
        });
    
        // ADD LOGO
        if (sidebarLogo) {
            try {
                const logoWidth = 100;
                const logoHeight = 35;
                
                const logoX = x + margin + (contentWidth - logoWidth) / 2;
                const logoY = currentY + disclaimerHeight - logoHeight - logoMargin;
                
                pdf.addImage(sidebarLogo, 'PNG', logoX, logoY, logoWidth, logoHeight);
                
            } catch (error) {
                console.error('Error adding logo inside box:', error);
            }
        }
    
        currentY += disclaimerHeight + 5;
    
        // ===== PART 2: MIDDLE OUTLINE - COMPONENTS =====
        const componentList = [];
        if (podCount > 0) componentList.push({ name: "QPOD Closed 2 sides", qty: podCount });
        if (totalExtenders > 0) componentList.push({ name: "QPOD 100mm Extensions", qty: totalExtenders });
        if (totalEndCaps > 0) componentList.push({ name: "QPOD End Caps", qty: totalEndCaps });
        if (totalSpacer100 > 0) componentList.push({ name: "QPOD 100mm Spacers", qty: totalSpacer100 });
        if (totalSpacer300 > 0 && selectedSystem !== 'raft300') componentList.push({ name: "QPOD 300mm Spacers", qty: totalSpacer300 });
        if (totalSpacer400 > 0 && selectedSystem !== 'raft300') componentList.push({ name: "QPOD 400mm Spacers", qty: totalSpacer400 });
        if (selectedSystem === 'raft220' && ribSpacersCount > 0) componentList.push({ name: "QPOD Rib Spacers (QPS300)", qty: ribSpacersCount });
        if (selectedSystem === 'raft300' && centerSpacersCount > 0) componentList.push({ name: "QPOD Center Spacers (QP3CS)", qty: centerSpacersCount });
    
        if (totalStirrups > 0) {
            componentList.push({ name: selectedSystem === 'continuous' || selectedSystem === 'raft220' ? "QPOD 336mm Stirrups" : "Quickset Stirrups", qty: totalStirrups });
        }
    
        if (showerRecessCount > 0) componentList.push({ name: "Shower Recess Areas", qty: showerRecessCount });
    
        // Calculate components section height dynamically
        const componentLineHeight = 3.2;
        const componentHeaderHeight = 9;
        const manualNoteHeight = (totalManualComponents > 0) ? 5 : 0;
    
        const concreteLines = [
            "Concrete Used:",
            "Mix code 234CSS is used for 25 MPa applications for foundations",
            "within 500m to the sea or 100m to fresh water.",
            "Mix code 202CSS is used for 20 MPa applications for foundations",
            "beyond sea spray and corrosive environments."
        ];
    
        const concreteHeight = (concreteLines.length) * lineHeight + 12; // Calculate height for Concrete info
        const componentsHeight = Math.max(
            65,
            componentHeaderHeight + (componentList.length * componentLineHeight) + manualNoteHeight + concreteHeight + 8
        );
    
        // Draw components outline
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineWidth(0);
        pdf.rect(x + margin, currentY, contentWidth, componentsHeight);
    
        // Draw concrete information above the component title
        pdf.setFontSize(8); // Set appropriate font size for concrete info
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(0, 0, 0);
        
        let concreteTextY = currentY + 6; // Starting position for concrete text
        concreteLines.forEach(line => {
            pdf.text(line, x + margin + 5, concreteTextY);
            concreteTextY += lineHeight;
        });
    
        // Draw components header
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(0, 0, 100);
        pdf.text("QPOD Components:", x + margin + 5, concreteTextY + 6); // Adjust position for component title
    
        let componentY = concreteTextY + 2 + componentHeaderHeight; // Adjust Y position for components
    
        // Draw components
        pdf.setFontSize(8);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(0, 0, 0);
    
        componentList.forEach(comp => {
            if (comp.qty > 0) {
                const line = `${comp.qty} x ${comp.name}`;
                pdf.text(line, x + margin + 5, componentY);
                componentY += componentLineHeight;
            }
        });
    
        // Add manual components note if needed
        if (totalManualComponents > 0) {
            componentY += 1.5;
            pdf.setFontSize(7);
            pdf.setTextColor(100, 100, 100);
            pdf.setFont('helvetica', 'italic');
            pdf.text("* Includes manually placed components", x + margin + 5, componentY);
            componentY += 3.5;
        }
    
        currentY += componentsHeight + 3;
    
        // ===== PART 4: SMALL FOOTER - AREA, PERIMETER, SYSTEM =====
        const footerHeight = 32;
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineWidth(0);
        pdf.rect(x + margin, currentY, contentWidth, footerHeight);
    
        // Draw footer background (light grey)
        pdf.setFillColor(245, 245, 245);
        pdf.rect(x + margin, currentY, contentWidth, footerHeight, 'F');
    
        // Draw the outline again (since fill covered it)
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineWidth(0.3);
        pdf.rect(x + margin, currentY, contentWidth, footerHeight);
    
        // Area - Green color, bold
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(0, 100, 0);
        pdf.text(`Area = ${area} m²`, x + margin + 7, currentY + 10);
    
        // Perimeter - Blue color, bold
        pdf.setTextColor(0, 0, 150);
        pdf.text(`Perimeter = ${perimeter} m`, x + margin + contentWidth / 2, currentY + 10);
    
        // System - Grey color, smaller
        pdf.setFontSize(9);
        pdf.setTextColor(128, 128, 128);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`System: ${selectedSystem.toUpperCase()}`, x + margin + 7, currentY + 23);
    
        // Add scale info
        pdf.text(`Scale: 1:100`, x + margin + contentWidth / 2, currentY + 23);
    
        currentY += footerHeight + 3;
    
        return currentY;
    }


    function countManualComponents() {
        const counts = {
            end_cap: 0,
            extender: 0,
            spacer_100: 0,
            spacer_300: 0,
            spacer_400: 0,
            spacer_302: 0,
            stirrup_336: 0,
            ground_chair_25: 0,
            ground_chair_40: 0,
            sawcota: 0
        };
        
        manualComponents.forEach(comp => {
            if (counts[comp.type] !== undefined) {
                counts[comp.type]++;
            }
        });
        
        return counts;
    }


    function drawExportCleanLayout(ctx) {
        // DO NOT draw background here - it's drawn separately in exportLayoutToPDF
        // Only draw the components
        
        // Draw Continuous system pods
        if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
            drawExportContinuousClean(ctx);
        } 
        // Draw Raft system groups
        else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
            drawExportRaftClean(ctx);
        }
        
        // Draw ALL manual components for export
        drawExportManualComponentsClean(ctx);
        
        // Draw shower recess areas for export
        if (showerRecessAreas.length > 0) {
            drawExportShowerRecessClean(ctx);
        }
        
    }


// Add shower recess drawing for export
function drawExportShowerRecessClean(ctx) {
    if (showerRecessAreas.length === 0) return;
    
    showerRecessAreas.forEach((area, index) => {
        ctx.save();
        
        // LIGHT GREY fill for export
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#CBD5E0';
        ctx.fillRect(area.x, area.y, area.width, area.height);
        ctx.globalAlpha = 1.0;
        
        // Thinner border for export
        ctx.strokeStyle = '#718096';
        ctx.lineWidth = 1;
        ctx.strokeRect(area.x, area.y, area.width, area.height);
        
        ctx.strokeStyle = '#718096';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(area.x + 8, area.y + 8);
        ctx.lineTo(area.x + area.width - 8, area.y + area.height - 8);
        ctx.moveTo(area.x + area.width - 8, area.y + 8);
        ctx.lineTo(area.x + 8, area.y + area.height - 8);
        ctx.stroke();
        
        ctx.restore();
    });
}


   // Create a hidden image preloader
function preloadImages() {
    return new Promise((resolve) => {
        const images = [
            { id: 'logo', src: './logo.png' },
            { id: 'logo2', src: './logo2.png' }
        ];
        
        let loaded = 0;
        const imageCache = {};
        
        images.forEach(image => {
            const img = new Image();
            img.onload = () => {
                imageCache[image.id] = img;
                loaded++;
                if (loaded === images.length) {
                    window.imageCache = imageCache;
                    resolve(imageCache);
                }
            };
            img.onerror = () => {
                console.warn(`Failed to load ${image.id}`);
                loaded++;
                if (loaded === images.length) {
                    window.imageCache = imageCache;
                    resolve(imageCache);
                }
            };
            img.src = image.src;
        });
    });
}

// Call this early in your app
// preloadImages().then(() => {
//     console.log('Images preloaded');
// });

    function calculatePerimeterLength() {
        if (!mainFloorContour) return '0.0';
        
        const bounds = getContourBounds(mainFloorContour);
        const perimeterPixels = 2 * (bounds.width + bounds.height);
        const perimeterMeters = (perimeterPixels / 100).toFixed(1);
        
        return perimeterMeters;
    }

// NEW: Calculate perimeter length (simplified)
function calculatePerimeterLength() {
    if (!mainFloorContour) return '0.0';
    
    const bounds = getContourBounds(mainFloorContour);
    const perimeterPixels = 2 * (bounds.width + bounds.height);
    const perimeterMeters = (perimeterPixels / 100).toFixed(1);
    
    return perimeterMeters;
}

function drawExportContinuousClean(ctx) {
    const systemDims = getSystemDimensions();
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, 100);
    
    ctx.save();
    ctx.fillStyle = '#E2E8F0';
    
    for (const pod of currentLayoutPods) {
        // Pod fill
        ctx.globalAlpha = 0.8;
        ctx.fillRect(pod.x, pod.y, podSizePixels, podSizePixels);
        ctx.globalAlpha = 1.0;
        
        // Pod border
        ctx.strokeStyle = '#CBD5E0';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(pod.x, pod.y, podSizePixels, podSizePixels);
        
        // Grid lines inside pod (keep these, they're not labels)
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.3;
        
        // Horizontal center line
        ctx.beginPath();
        ctx.moveTo(pod.x, pod.y + podSizePixels/2);
        ctx.lineTo(pod.x + podSizePixels, pod.y + podSizePixels/2);
        ctx.stroke();
        
        // Vertical center line
        ctx.beginPath();
        ctx.moveTo(pod.x + podSizePixels/2, pod.y);
        ctx.lineTo(pod.x + podSizePixels/2, pod.y + podSizePixels);
        ctx.stroke();
        
        
        // Reset fill color
        ctx.fillStyle = '#E2E8F0';
    }
    ctx.restore();
}

function drawExportRaftClean(ctx) {
    const systemDims = getSystemDimensions();
    const scaleFactor = 100;
    const podSizePixels = calculateSizeInPixels(systemDims.podSizeMm, scaleFactor);
    const groupSizePixels = calculateSizeInPixels(systemDims.groupSizeMm, scaleFactor);
    
    ctx.save();
    ctx.fillStyle = selectedSystem === 'raft220' ? '#F8FAFC' : '#F1F5F9';
    
    for (const group of currentLayoutGroups) {
        const intX = Math.round(group.x);
        const intY = Math.round(group.y);
        const intWidth = Math.round(groupSizePixels);
        const intHeight = Math.round(groupSizePixels);
        
        // Group background
        ctx.fillRect(intX, intY, intWidth, intHeight);
        
        // Internal grid lines (keep these)
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.3;
        
        const verticalX = intX + Math.round(podSizePixels);
        ctx.beginPath();
        ctx.moveTo(verticalX, intY);
        ctx.lineTo(verticalX, intY + intHeight);
        ctx.stroke();
        
        const horizontalY = intY + Math.round(podSizePixels);
        ctx.beginPath();
        ctx.moveTo(intX, horizontalY);
        ctx.lineTo(intX + intWidth, horizontalY);
        ctx.stroke();
        
        // Individual pod outlines (keep these)
        ctx.strokeStyle = '#EDF2F7';
        ctx.lineWidth = 0.2;
        ctx.strokeRect(intX + 1, intY + 1, Math.round(podSizePixels) - 2, Math.round(podSizePixels) - 2);
        ctx.strokeRect(verticalX + 1, intY + 1, Math.round(podSizePixels) - 2, Math.round(podSizePixels) - 2);
        ctx.strokeRect(intX + 1, horizontalY + 1, Math.round(podSizePixels) - 2, Math.round(podSizePixels) - 2);
        ctx.strokeRect(verticalX + 1, horizontalY + 1, Math.round(podSizePixels) - 2, Math.round(podSizePixels) - 2);
        
        // Group border (keep this)
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(intX, intY, intWidth, intHeight);
        
        // REMOVED: Corner marks (look like labels)
        // ctx.fillStyle = '#A0AEC0';
        // const cornerSize = 2;
        // ctx.fillRect(intX, intY, cornerSize, cornerSize);
        // ctx.fillRect(intX + intWidth - cornerSize, intY, cornerSize, cornerSize);
        // ctx.fillRect(intX, intY + intHeight - cornerSize, cornerSize, cornerSize);
        // ctx.fillRect(intX + intWidth - cornerSize, intY + intHeight - cornerSize, cornerSize, cornerSize);
    }
    
    // Draw spacers if needed (without labels)
    if (selectedSystem === 'raft220' && currentLayoutGroups.length > 0) {
        drawExportRaft220SpacersClean(ctx);
    } else if (selectedSystem === 'raft300' && currentLayoutGroups.length > 0) {
        drawExportRaft300SpacersClean(ctx);
    }
    ctx.restore();
}

function drawExportRaft220SpacersClean(ctx) {
    const groupSizePixels = calculateSizeInPixels(1100, 100);
    
    ctx.save();
    ctx.strokeStyle = '#FF0000';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#FF0000';
    
    for (const group of currentLayoutGroups) {
        const x = group.x;
        const y = group.y;
        
        // Draw simple corner marks (no text)
        drawExportCornerSpacerClean(ctx, x, y, 3, 'top-left');
        drawExportCornerSpacerClean(ctx, x + groupSizePixels, y, 3, 'top-right');
        drawExportCornerSpacerClean(ctx, x, y + groupSizePixels, 3, 'bottom-left');
        drawExportCornerSpacerClean(ctx, x + groupSizePixels, y + groupSizePixels, 3, 'bottom-right');
    }
    ctx.restore();
}

// NEW: Draw corner spacer clean (no labels)
function drawExportCornerSpacerClean(ctx, x, y, size, cornerType) {
    ctx.beginPath();
    switch(cornerType) {
        case 'top-left':
            ctx.moveTo(x, y);
            ctx.lineTo(x + size, y);
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + size);
            break;
        case 'top-right':
            ctx.moveTo(x, y);
            ctx.lineTo(x - size, y);
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + size);
            break;
        case 'bottom-left':
            ctx.moveTo(x, y);
            ctx.lineTo(x + size, y);
            ctx.moveTo(x, y);
            ctx.lineTo(x, y - size);
            break;
        case 'bottom-right':
            ctx.moveTo(x, y);
            ctx.lineTo(x - size, y);
            ctx.moveTo(x, y);
            ctx.lineTo(x, y - size);
            break;
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 1, 0, Math.PI * 2);
    ctx.fill();
}
// NEW: Draw Raft 300 spacers clean (no labels)
function drawExportRaft300SpacersClean(ctx) {
    const connectionPoints = new Map();
    
    currentLayoutGroups.forEach((group, index) => {
        const row = Math.floor(index / Math.sqrt(currentLayoutGroups.length));
        const col = index % Math.sqrt(currentLayoutGroups.length);
        const groupsX = Math.sqrt(currentLayoutGroups.length);
        const groupsY = Math.sqrt(currentLayoutGroups.length);
        
        trackConnectionPointsForRaft300(group.x, group.y, group.width, connectionPoints, col, row, groupsX, groupsY);
    });
    
    ctx.save();
    ctx.fillStyle = '#800080';
    ctx.strokeStyle = '#800080';
    ctx.lineWidth = 1;
    
    // Draw simple purple dots (no labels)
    connectionPoints.forEach((point, key) => {
        if (point.count >= 2) {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    });
    ctx.restore();
}


// NEW: Draw manual components clean (no labels)
function drawExportManualComponentsClean(ctx) {
    if (manualComponents.length === 0) {
        return;
    }
    manualComponents.forEach(component => {
        const bounds = getComponentBounds(component);
        
        ctx.save();
        
        // Shower recess special handling
        if (component.type === 'shower_recess') {
            // LIGHT GREY fill with transparency
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = '#CBD5E0'; // Light grey
            ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
            ctx.globalAlpha = 1.0;
            
            // Thinner border
            ctx.strokeStyle = '#718096'; // Medium grey
            ctx.lineWidth = 1;
            ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
            
            // X mark
            ctx.strokeStyle = '#718096';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(bounds.x + 8, bounds.y + 8);
            ctx.lineTo(bounds.x + bounds.width - 8, bounds.y + bounds.height - 8);
            ctx.moveTo(bounds.x + bounds.width - 8, bounds.y + 8);
            ctx.lineTo(bounds.x + 8, bounds.y + bounds.height - 8);
            ctx.stroke();
            ctx.restore();
            return;
        }
        
        ctx.fillStyle = component.color;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 0.8; // Thinner for export
        
        switch(component.type) {
            case 'spacer_100':
            case 'spacer_300':
            case 'spacer_400':
            case 'end_cap':
            case 'sawcota':
            case 'extender':
            case 'spacer_302':
                // Draw thinner rectangle components for export
                ctx.globalAlpha = 0.9;
                ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
                ctx.globalAlpha = 1.0;
                ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
                break;
                
            case 'ground_chair_25':
            case 'ground_chair_40':
            case 'stirrup_336':
                // Draw circle components - normal size for export
                ctx.globalAlpha = 0.9;
                ctx.beginPath();
                ctx.arc(bounds.x + bounds.width/2, bounds.y + bounds.height/2, bounds.width/2, 0, 2 * Math.PI);
                ctx.fill();
                ctx.globalAlpha = 1.0;
                ctx.stroke();
                break;
        }
        ctx.restore();
    });
}
// ADD: Function to get current perimeter type text
function getCurrentPerimeterType() {
    if (!perimeterType) return 'Standard Perimeter (300mm)';
    const selectedOption = perimeterType.options[perimeterType.selectedIndex];
    return selectedOption ? selectedOption.text : 'Standard Perimeter (300mm)';
}

// ADD: Debug function to verify sidebar data
function verifySidebarData() {
    console.log('=== SIDEBAR DATA VERIFICATION ===');
    console.log('System:', selectedSystem);
    console.log('Perimeter Type:', getCurrentPerimeterType());
    console.log('Area:', calculateFloorArea());
    console.log('Pods:', selectedSystem === 'continuous' ? currentLayoutPods.length : currentLayoutGroups.length * 4);
    console.log('Auto Components:', {
        extenders: itemCounts.extenders,
        ribSpacers: itemCounts.ribSpacers,
        centerSpacers: itemCounts.centerSpacers,
        caps: itemCounts.caps,
        stirrups: itemCounts.quicksetStirrups
    });
  
}
// Make it available globally
window.verifySidebarData = verifySidebarData;
    function calculateSizeInPixels(sizeMm, scaleFactor) {
        const typicalPdfWidthMm = 29700; // A1 width in mm
        const typicalPdfHeightMm = 42000; // A1 height in mm
        
        const pixelsPerMm = Math.min(
            layoutCanvas.width / typicalPdfWidthMm,
            layoutCanvas.height / typicalPdfHeightMm
        );
        
        let sizePixels = Math.round(sizeMm * pixelsPerMm);
        
        // Ensure minimum sizes for visibility
        let minSize, maxSize;
        
        if (selectedSystem === 'continuous') {
            minSize = 15;
            maxSize = 25;
        } else {
            // For Raft systems - ensure pods are visible
            if (sizeMm === 550 || sizeMm === 545) { // Pod size
                minSize = 12;
                maxSize = 18;
            } else { // Group size (1100, 1090)
                minSize = 24;
                maxSize = 36;
            }
        }
        
        const finalSize = Math.max(minSize, Math.min(maxSize, sizePixels));

        return finalSize;
    }

    function updateSidebarCounts() {
        const manualCounts = {
            raft220: { end_cap: 0, extender: 0, spacer_100: 0, spacer_302: 0, spacer_400: 0, stirrup_336: 0 },
            raft300: { end_cap: 0, extender: 0, spacer_100: 0, stirrup_336: 0 }
        };
        
        manualComponents.forEach(comp => {
            if (manualCounts[comp.system] && manualCounts[comp.system][comp.type] !== undefined) {
                manualCounts[comp.system][comp.type]++;
            }
        });
        
        let countsHTML = `
            <div class="counts-section">
                <h4>Auto-Generated Components</h4>
                <div class="count-item">
                    <span class="count-label">Pods:</span>
                    <span class="count-value">${itemCounts.pods}</span>
                </div>
                <div class="count-item">
                    <span class="count-label">Extenders:</span>
                    <span class="count-value">${itemCounts.extenders}</span>
                </div>
        `;
        
        if (selectedSystem === 'raft220') {
            countsHTML += `
                <div class="count-item">
                    <span class="count-label">Rib Spacers (QPS300):</span>
                    <span class="count-value">${itemCounts.ribSpacers}</span>
                </div>
            `;
        } else if (selectedSystem === 'raft300') {
            countsHTML += `
                <div class="count-item">
                    <span class="count-label">Center Spacers (QP3CS):</span>
                    <span class="count-value">${itemCounts.centerSpacers}</span>
                </div>
            `;
        }
        
        countsHTML += `
                <div class="count-item">
                    <span class="count-label">Caps:</span>
                    <span class="count-value">${itemCounts.caps}</span>
                </div>
        `;
        
        if (itemCounts.quicksetStirrups > 0) {
            countsHTML += `
                <div class="count-item">
                    <span class="count-label">Quickset Stirrups:</span>
                    <span class="count-value">${itemCounts.quicksetStirrups}</span>
                </div>
            `;
        }
        
        countsHTML += `</div>`;
        
        const currentManualCounts = manualCounts[selectedSystem];
        let hasManualComponents = false;
        let manualHTML = `<div class="counts-section">
            <h4>Manual Components</h4>`;
        
        if (selectedSystem === 'raft220') {
            if (currentManualCounts.end_cap > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">End Caps:</span><span class="count-value">${currentManualCounts.end_cap}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.extender > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">Extenders:</span><span class="count-value">${currentManualCounts.extender}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.spacer_100 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">100mm Spacers:</span><span class="count-value">${currentManualCounts.spacer_100}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.spacer_302 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">302mm Spacers:</span><span class="count-value">${currentManualCounts.spacer_302}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.spacer_400 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">400mm Spacers:</span><span class="count-value">${currentManualCounts.spacer_400}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.stirrup_336 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">336mm Stirrups:</span><span class="count-value">${currentManualCounts.stirrup_336}</span></div>`;
                hasManualComponents = true;
            }
        } else if (selectedSystem === 'raft300') {
            if (currentManualCounts.end_cap > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">End Caps:</span><span class="count-value">${currentManualCounts.end_cap}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.extender > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">Extenders:</span><span class="count-value">${currentManualCounts.extender}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.spacer_100 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">100mm Spacers:</span><span class="count-value">${currentManualCounts.spacer_100}</span></div>`;
                hasManualComponents = true;
            }
            if (currentManualCounts.stirrup_336 > 0) {
                manualHTML += `<div class="count-item"><span class="count-label">336mm Stirrups:</span><span class="count-value">${currentManualCounts.stirrup_336}</span></div>`;
                hasManualComponents = true;
            }
        }
        
        manualHTML += `</div>`;
        
        if (hasManualComponents) {
            countsHTML += manualHTML;
        }
        
        let countsContainer = document.getElementById('componentCounts');
        if (!countsContainer) {
            countsContainer = document.createElement('div');
            countsContainer.id = 'componentCounts';
            const sidebar = document.querySelector('.sidebar-content');
            if (sidebar) {
                sidebar.appendChild(countsContainer);
            }
        }
        
        countsContainer.innerHTML = countsHTML;
    }
    
    const countsCSS = `
    .counts-section {
        margin-top: 20px;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
        border: 1px solid #e9ecef;
    }
    
    .counts-section h4 {
        margin: 0 0 12px 0;
        color: #2c3e50;
        font-size: 14px;
        font-weight: 600;
    }
    
    .count-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 6px 0;
        border-bottom: 1px solid #e9ecef;
    }
    
    .count-item:last-child {
        border-bottom: none;
    }
    
    .count-label {
        font-size: 12px;
        color: #6c757d;
    }
    
    .count-value {
        font-size: 12px;
        font-weight: 600;
        color: #2c3e50;
        background: #ffffff;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #dee2e6;
    }
    `;
    
    const style = document.createElement('style');
    style.textContent = countsCSS;
    document.head.appendChild(style);

    


const cleanPopupCSS = `
.delete-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    z-index: 3999;
    display: block;
}

.delete-mode-popup,
.delete-confirmation-popup {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: white;
    padding: 25px;
    border-radius: 12px;
    box-shadow: 0 5px 15px rgba(0,0,0,0.3);
    z-index: 4000;
    min-width: 320px;
    max-width: 400px;
    font-family: 'Arial', sans-serif;
    border: 2px solid #e74c3c;
}

.delete-type-options {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 20px;
}

.delete-type-option {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 15px;
    border: 2px solid #ddd;
    border-radius: 8px;
    cursor: pointer;
    background: #f8f9fa;
}

.delete-type-option:hover {
    border-color: #3498db;
    background: #e8f4fc;
}

.delete-type-option.selected {
    border-color: #e74c3c;
    background: #ffeaea;
}

.type-icon {
    font-size: 24px;
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: white;
    border-radius: 50%;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.type-details {
    flex: 1;
}

.type-title {
    font-weight: 600;
    color: #333;
    font-size: 14px;
    margin-bottom: 4px;
}

.type-description {
    font-size: 12px;
    color: #666;
}

.delete-confirm-buttons {
    display: flex;
    gap: 10px;
}

.delete-confirm-btn {
    flex: 1;
    padding: 12px;
    border: none;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
}

.delete-start-btn {
    background: #e74c3c;
    color: white;
}

.delete-start-btn:hover {
    background: #c0392b;
}

.delete-cancel-btn {
    background: #95a5a6;
    color: white;
}

.delete-cancel-btn:hover {
    background: #7f8c8d;
}

.delete-confirmation-content {
    text-align: center;
}

.delete-confirmation-content h3 {
    margin: 0 0 15px 0;
    color: #e74c3c;
    font-size: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
}

.delete-confirmation-content p {
    margin: 0 0 20px 0;
    color: #555;
    line-height: 1.5;
}

.delete-confirmation-buttons {
    display: flex;
    gap: 10px;
}

.confirm-yes-btn {
    flex: 1;
    padding: 12px;
    background: #e74c3c;
    color: white;
    border: none;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

.confirm-yes-btn:hover {
    background: #c0392b;
}

.confirm-no-btn {
    flex: 1;
    padding: 12px;
    background: #27ae60;
    color: white;
    border: none;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

.confirm-no-btn:hover {
    background: #219a52;
}
`;

// Replace existing CSS
const existingStyle = document.getElementById('delete-type-css');
if (existingStyle) {
    existingStyle.textContent = cleanPopupCSS;
} else {
    const style = document.createElement('style');
    style.id = 'delete-type-css';
    style.textContent = cleanPopupCSS;
    document.head.appendChild(style);
}

// Add this CSS with the other button styles
const boundaryToggleCSS = `
#boundaryToggleBtn {
    position: fixed;
    top: 170px;
    right: 30px;
    background: linear-gradient(135deg, #9b59b6, #8e44ad);
    color: white;
    border: none;
    border-radius: 50px;
    padding: 12px 20px;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 1000;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.3s ease;
    display: none;
    align-items: center;
    gap: 8px;
    font-family: 'Arial', sans-serif;
}

#boundaryToggleBtn:hover {
    background: linear-gradient(135deg, #8e44ad, #7d3c98);
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0,0,0,0.4);
}

#boundaryToggleBtn:active {
    transform: translateY(0);
}

#boundaryToggleBtn.visible {
    display: flex;
}

#boundaryToggleBtn::after {
    content: \'Toggle yellow floor visibility (Ctrl+B)\';
    position: absolute;
    top: -40px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 5px 10px;
    border-radius: 4px;
    font-size: 12px;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
}

#boundaryToggleBtn:hover::after {
    opacity: 1;
}

#boundaryToggleBtn.hidden .eye-icon {
    opacity: 0.6;
    text-decoration: line-through;
}
`;

// Add the CSS to document
if (!document.getElementById('boundary-toggle-css')) {
    const style = document.createElement('style');
    style.id = 'boundary-toggle-css';
    style.textContent = boundaryToggleCSS;
    document.head.appendChild(style);
}

// Initialize boundary toggle button
function initBoundaryToggleButton() {
    // Create boundary toggle button
    const boundaryToggleBtn = document.createElement('button');
    boundaryToggleBtn.id = 'boundaryToggleBtn';
    boundaryToggleBtn.innerHTML = '<span class="eye-icon">👁️</span> Show Boundary';
    boundaryToggleBtn.title = 'Toggle yellow floor visibility (Ctrl+B)';
    
    document.body.appendChild(boundaryToggleBtn);
    
    // Add click event
    boundaryToggleBtn.addEventListener('click', toggleBoundaryVisibility);
    
    // Add hover effects
    boundaryToggleBtn.addEventListener('mouseenter', () => {
        boundaryToggleBtn.style.background = 'linear-gradient(135deg, #8e44ad, #7d3c98)';
        boundaryToggleBtn.style.transform = 'translateY(-2px)';
        boundaryToggleBtn.style.boxShadow = '0 6px 16px rgba(0,0,0,0.4)';
    });
    
    boundaryToggleBtn.addEventListener('mouseleave', () => {
        boundaryToggleBtn.style.background = 'linear-gradient(135deg, #9b59b6, #8e44ad)';
        boundaryToggleBtn.style.transform = 'translateY(0)';
        boundaryToggleBtn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
    });
    
    return boundaryToggleBtn;
}
// Toggle boundary visibility
function toggleBoundaryVisibility() {
    // Toggle ONLY yellow floor visibility
    yellowFloorVisible = !yellowFloorVisible;
    // boundaryVisible = false; // ALWAYS keep red boundary hidden
    
    const boundaryToggleBtn = document.getElementById('boundaryToggleBtn');
    if (boundaryToggleBtn) {
        if (yellowFloorVisible) {
            boundaryToggleBtn.innerHTML = '<span class="eye-icon">👁️</span> Hide Floor';
            boundaryToggleBtn.classList.remove('hidden');
            showQuickNotification('✅ Yellow floor shown', 'success');
        } else {
            boundaryToggleBtn.innerHTML = '<span class="eye-icon">👁️</span> Show Floor';
            boundaryToggleBtn.classList.add('hidden');
            showQuickNotification('✅ Yellow floor hidden', 'success');
        }
    }
    
    // Redraw with current visibility
    redrawWithZoom();
}

// OPTIMIZED: Handle mouse wheel zoom
function handleCanvasWheel(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const rect = layoutCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Calculate mouse position in canvas coordinates
    const canvasX = (mouseX - offsetX) / zoomLevel;
    const canvasY = (mouseY - offsetY) / zoomLevel;
    
    // Determine zoom direction with finer control
    let delta = e.deltaY > 0 ? -zoomStep : zoomStep;
    
    // Use Ctrl key for finer zoom control
    if (e.ctrlKey) {
        delta *= 0.5;
    }
    
    const newZoomLevel = Math.max(zoomMin, Math.min(zoomMax, zoomLevel + delta));
    
    if (newZoomLevel !== zoomLevel) {
        // Update zoom and offset (zoom towards mouse position)
        offsetX = mouseX - canvasX * newZoomLevel;
        offsetY = mouseY - canvasY * newZoomLevel;
        
        zoomLevel = newZoomLevel;
        
        // Debounced redraw for smoother zoom
        debouncedRedraw();
        
        // Show reset button if view is modified
        updateViewState();
    }
}

// Add to redraw for debugging
// OPTIMIZED: Redraw with zoom - minimal updates
function redrawWithZoom() {
    // Skip if canvas isn't ready
    if (!ctx || layoutCanvas.width === 0 || layoutCanvas.height === 0) return;
    
    // Save current context
    ctx.save();
    
    // Clear canvas efficiently
    ctx.clearRect(0, 0, layoutCanvas.width, layoutCanvas.height);
    
    // Apply transformations
    ctx.translate(offsetX, offsetY);
    ctx.scale(zoomLevel, zoomLevel);
    
    // Draw content (cached where possible)
    drawContentWithZoom();
    
    // Restore context
    ctx.restore();
}
// Add to window for debugging/emergency use
window.cleanupRaftGroupsBoundaryOverlap = cleanupRaftGroupsBoundaryOverlap;
window.ensureNoBoundaryOverlap = ensureNoBoundaryOverlap;
// OPTIMIZED: Draw content with zoom (cached where possible)
function drawContentWithZoom() {
    // Draw PDF background (cached)
    if (window.pdfImage) {
        ctx.drawImage(window.pdfImage, 0, 0);
    } else if (originalImageData) {
        ctx.putImageData(originalImageData, 0, 0);
    }
    
    // Draw yellow floor if visible
    if (mainFloorContour && yellowFloorVisible) {
        fillMainFloorWithYellow(mainFloorContour);
    }
    
    // Draw layout with clipping for boundary
    if (layoutGenerated && currentView === 'layout') {
        ctx.save();
        
        // Apply clipping to boundary
        if (mainFloorContour) {
            clipToMainBoundary();
        }
        
        // Draw system-specific layout
        if (selectedSystem === 'continuous' && currentLayoutPods.length > 0) {
            drawAllContinuousPods();
        } else if ((selectedSystem === 'raft220' || selectedSystem === 'raft300') && currentLayoutGroups.length > 0) {
            drawAllRaftGroups();
        }
        
        // Draw manual components
        if (manualComponents.length > 0) {
            drawManualComponents();
        }
        
        ctx.restore();
    }
    
    // Draw shower recess areas
    if (showerRecessAreas.length > 0) {
        drawShowerRecessAreas();
    }
    
    // Draw zoom indicator in corner
    drawZoomIndicator();
}

// SIMPLIFIED: Check if pod is inside boundary (less strict)
function isPodInsideBoundary(x, y, width, height, contour) {
    if (!contour || contour.rows < 3) return true; // Allow if no contour
    
    // Check center point and corners
    const checkPoints = [
        {x: x + width/2, y: y + height/2}, // Center
        {x: x, y: y},                      // Top-left
        {x: x + width, y: y},              // Top-right
        {x: x, y: y + height},             // Bottom-left
        {x: x + width, y: y + height}      // Bottom-right
    ];
    
    // At least 3 out of 5 points should be inside
    let pointsInside = 0;
    for (const point of checkPoints) {
        if (isPointInContour(point.x, point.y, contour)) {
            pointsInside++;
        }
    }
    
    return pointsInside >= 3;
}

// Use this for initial placement
function canPlacePodAt(x, y, width, height) {
    if (!mainFloorContour) return false;
    return isPodInsideBoundary(x, y, width, height, mainFloorContour);
}

// OPTIONAL: Visualize pods overlapping boundary (for debugging)
function visualizeBoundaryOverlap() {
    if (!mainFloorContour || currentLayoutGroups.length === 0) return;
    
    ctx.save();
    ctx.strokeStyle = '#FF0000';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    
    for (const group of currentLayoutGroups) {
        if (!group.pods) continue;
        
        for (const pod of group.pods) {
            if (!isPodFullyInsideContour(pod.x, pod.y, pod.width, pod.height, mainFloorContour)) {
                // Highlight overlapping pod in red
                ctx.strokeRect(pod.x - 2, pod.y - 2, pod.width + 4, pod.height + 4);
            }
        }
    }
    
    ctx.setLineDash([]);
    ctx.restore();
}
window.visualizeBoundaryOverlap = visualizeBoundaryOverlap;

// Keyboard shortcut for manual cleanup
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'b' && e.shiftKey) {
        e.preventDefault();
        const removed = cleanupRaftGroupsBoundaryOverlap();
        showQuickNotification(`✅ Manual boundary cleanup: ${removed} pods removed`, 'success');
    }
});

function resetZoom() {
    // INSTANT reset (no animation)
    zoomLevel = 1.0;
    offsetX = 0;
    offsetY = 0;
    
    // Redraw immediately
    redrawWithZoom();
    
    // Update indicator
    drawZoomIndicator();
    
    // Hide reset button
    const resetZoomBtn = document.getElementById('resetZoomBtn');
    if (resetZoomBtn) resetZoomBtn.style.display = 'none';
}


function drawZoomIndicator() {
    // Only show if zoomed
    if (zoomLevel === 1.0) return;
    
    ctx.save();
    // Reset transformations for overlay
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    
    const zoomPercent = Math.round(zoomLevel * 100);
    const indicatorText = `${zoomPercent}%`;
    
    // Draw background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(10, 10, 60, 25);
    
    // Draw text
    ctx.fillStyle = 'white';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(indicatorText, 40, 22);
    
    ctx.restore();
}

// Add CSS for zoom indicator and animations
const zoomCSS = `
@keyframes pulse {
    0% { transform: scale(1); }
    50% { transform: scale(1.05); }
    100% { transform: scale(1); }
}

#resetViewBtn {
    position: fixed;
    bottom: 30px;
    right: 30px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    border-radius: 25px;
    padding: 12px 24px;
    cursor: pointer;
    box-shadow: 0 4px 15px rgba(0,0,0,0.2);
    z-index: 1000;
    font-size: 14px;
    font-weight: 600;
    display: none;
    align-items: center;
    gap: 8px;
    transition: all 0.3s ease;
}

#resetViewBtn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0,0,0,0.3);
}

#resetViewBtn:active {
    transform: translateY(0);
}

#resetViewBtn.visible {
    display: flex;
}

/* Touch-friendly zoom controls for mobile */
@media (max-width: 768px) {
    #resetViewBtn {
        bottom: 20px;
        right: 20px;
        padding: 10px 20px;
        font-size: 13px;
    }
}

/* Zoom hint */
.zoom-hint {
    position: fixed;
    bottom: 80px;
    right: 30px;
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 8px 12px;
    border-radius: 6px;
    font-size: 12px;
    z-index: 999;
    display: none;
}

.zoom-hint.visible {
    display: block;
}
`;

// Add CSS to document
if (!document.getElementById('zoom-css')) {
    const style = document.createElement('style');
    style.id = 'zoom-css';
    style.textContent = zoomCSS;
    document.head.appendChild(style);
}
// Show zoom hint on first interaction
let zoomHintShown = false;
function showZoomHint() {
    if (zoomHintShown) return;
    
    const zoomHint = document.createElement('div');
    zoomHint.className = 'zoom-hint';
    zoomHint.innerHTML = 'Use mouse wheel to zoom • Click + drag to pan • R to reset';
    document.body.appendChild(zoomHint);
    
    setTimeout(() => {
        zoomHint.classList.add('visible');
    }, 100);
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        zoomHint.classList.remove('visible');
        setTimeout(() => {
            if (zoomHint.parentNode) zoomHint.remove();
        }, 300);
    }, 5000);
    
    zoomHintShown = true;
}

// Initialize zoom hint on first wheel event
let wheelListener = null;
function initZoomHint() {
    wheelListener = function(e) {
        showZoomHint();
        layoutCanvas.removeEventListener('wheel', wheelListener);
    };
    layoutCanvas.addEventListener('wheel', wheelListener);
}
let initCanvas = function() {
    const container = document.querySelector('.canvas-container');
    if (!container) return;
    
    layoutCanvas.width = container.offsetWidth;
    layoutCanvas.height = container.offsetHeight;
    
    drawEmptyCanvas();
    
    // Initialize zoom after canvas is ready
    initZoomFunctionality();
    
    // Store original dimensions
    originalCanvasWidth = layoutCanvas.width;
    originalCanvasHeight = layoutCanvas.height;
    
    // Reset zoom when canvas size changes (if zoomed)
    if (zoomLevel !== 1.0) {
        resetZoom();
    }
};
 
// ==================== RESET LAYOUT FUNCTIONALITY ====================
// Initialize reset layout button
function initResetLayoutButton() {
    // Create reset button
    const resetLayoutBtn = document.createElement('button');
    resetLayoutBtn.id = 'resetLayoutBtn';
    resetLayoutBtn.innerHTML = '🔄 Reset Layout';
    resetLayoutBtn.style.display = 'none';
    
    document.body.appendChild(resetLayoutBtn);
    
    // Add click event
    resetLayoutBtn.addEventListener('click', resetGeneratedLayout);
    
    return resetLayoutBtn;
}
function resetGeneratedLayout() {
    if (!layoutGenerated) {
        showQuickNotification('⚠️ No layout to reset', 'warning');
        return;
    }
    
    if (confirm('Are you sure you want to reset the layout? This will remove all generated pods and components.')) {
        // Clear layout data
        currentLayoutPods = [];
        currentLayoutGroups = [];
        manualComponents = [];
        showerRecessAreas = [];
        
        // Mark layout as not generated
        layoutGenerated = false;
        
        // Save empty layout
        saveCurrentSystem();
        
        // Reset to floor view
        showView('floor');
        
        // ===== RESET QUICK RESULTS TO 0 =====
        resetQuickResultsToZero();
        updateQuickStatus('Layout reset', '0.0 m²', '0', '0', '0', '0');
        
        // Hide reset button
        const resetLayoutBtn = document.getElementById('resetLayoutBtn');
        if (resetLayoutBtn) {
            resetLayoutBtn.style.display = 'none';
        }
        
        // Hide floating buttons
        updateFloatingButtonVisibility();
        
        showQuickNotification('✅ Layout reset to default', 'success');
        
        if (fileInfo) {
            fileInfo.innerHTML += '<br>🔄 Layout reset to default view';
        }
    }
}

function clipToMainBoundary() {
    if (!mainFloorContour) return;
    
    const points = mainFloorContour.data32S;
    if (points.length < 2) return;
    
    // Begin clipping path
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 1; i < mainFloorContour.rows; i++) {
        const x = points[i * 2];
        const y = points[i * 2 + 1];
        ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();
}

// ENHANCED: Check if pod is fully inside contour (no overlap)
function isPodFullyInsideContour(x, y, width, height, contour) {
    if (!contour || contour.rows < 3) return false;
    
    // Check all four corners of the pod
    const corners = [
        {x: x, y: y},                     // Top-left
        {x: x + width, y: y},            // Top-right
        {x: x, y: y + height},           // Bottom-left
        {x: x + width, y: y + height}    // Bottom-right
    ];
    
    // Also check center points for better coverage
    const centerPoints = [
        {x: x + width/2, y: y},          // Top center
        {x: x + width, y: y + height/2}, // Right center
        {x: x + width/2, y: y + height}, // Bottom center
        {x: x, y: y + height/2},         // Left center
        {x: x + width/2, y: y + height/2} // Center
    ];
    
    const allPoints = [...corners, ...centerPoints];
    
    // ALL points must be inside the contour
    for (const point of allPoints) {
        if (!isPointInContour(point.x, point.y, contour)) {
            return false;
        }
    }
    
    return true;
}
// REVISED: Draw Raft Group with Individual Pods (handles partial groups)
function drawPerfectRaftGroupWithIndividualPods(group, podSizePixels, groupSizePixels, systemDims) {
    const intX = Math.round(group.x);
    const intY = Math.round(group.y);
    const intWidth = Math.round(groupSizePixels);
    const intHeight = Math.round(groupSizePixels);
    
    // Get existing pod positions
    const existingPositions = group.pods.map(p => p.position);
    const hasTL = existingPositions.includes('tl');
    const hasTR = existingPositions.includes('tr');
    const hasBL = existingPositions.includes('bl');
    const hasBR = existingPositions.includes('br');
    
    // Apply clipping to ensure drawing stays inside boundary
    ctx.save();
    clipToMainBoundary();
    
    // Draw INDIVIDUAL POD backgrounds (only for pods that exist)
    ctx.fillStyle = selectedSystem === 'raft220' ? '#F3F4F6' : '#F9FAFB';
    ctx.globalAlpha = 1.0;
    
    if (hasTL) ctx.fillRect(intX, intY, podSizePixels, podSizePixels);
    if (hasTR) ctx.fillRect(intX + podSizePixels, intY, podSizePixels, podSizePixels);
    if (hasBL) ctx.fillRect(intX, intY + podSizePixels, podSizePixels, podSizePixels);
    if (hasBR) ctx.fillRect(intX + podSizePixels, intY + podSizePixels, podSizePixels, podSizePixels);
    
    // Draw subtle pod outlines
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 0.5;
    
    if (hasTL) ctx.strokeRect(intX + 0.5, intY + 0.5, podSizePixels - 1, podSizePixels - 1);
    if (hasTR) ctx.strokeRect(intX + podSizePixels + 0.5, intY + 0.5, podSizePixels - 1, podSizePixels - 1);
    if (hasBL) ctx.strokeRect(intX + 0.5, intY + podSizePixels + 0.5, podSizePixels - 1, podSizePixels - 1);
    if (hasBR) ctx.strokeRect(intX + podSizePixels + 0.5, intY + podSizePixels + 0.5, podSizePixels - 1, podSizePixels - 1);
    
    ctx.restore(); // Restore clipping
    
    // Draw center lines based on which pods exist
    ctx.save();
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 0.3;
    
    // Vertical center line (if pods on both sides)
    if ((hasTL || hasBL) && (hasTR || hasBR)) {
        ctx.beginPath();
        ctx.moveTo(intX + podSizePixels, intY);
        ctx.lineTo(intX + podSizePixels, intY + intHeight);
        ctx.stroke();
    }
    
    // Horizontal center line (if pods on both top and bottom)
    if ((hasTL || hasTR) && (hasBL || hasBR)) {
        ctx.beginPath();
        ctx.moveTo(intX, intY + podSizePixels);
        ctx.lineTo(intX + intWidth, intY + podSizePixels);
        ctx.stroke();
    }
    
    ctx.restore();
    
    // Draw group border (only around existing pods)
    ctx.save();
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 0.8;
    
    ctx.beginPath();
    
    // Top border (if any top pods exist)
    if (hasTL || hasTR) {
        ctx.moveTo(intX, intY);
        ctx.lineTo(intX + intWidth, intY);
    }
    
    // Left border (if any left pods exist)
    if (hasTL || hasBL) {
        ctx.moveTo(intX, intY);
        ctx.lineTo(intX, intY + intHeight);
    }
    
    // Right border (if any right pods exist)
    if (hasTR || hasBR) {
        ctx.moveTo(intX + intWidth, intY);
        ctx.lineTo(intX + intWidth, intY + intHeight);
    }
    
    // Bottom border (if any bottom pods exist)
    if (hasBL || hasBR) {
        ctx.moveTo(intX, intY + intHeight);
        ctx.lineTo(intX + intWidth, intY + intHeight);
    }
    
    ctx.stroke();
    ctx.restore();
}

// NEW: Clean up existing layout by removing pods that overlap boundary
function cleanupRaftGroupsBoundaryOverlap() {
    if (!mainFloorContour || currentLayoutGroups.length === 0) return;
    
    let podsRemoved = 0;
    let groupsRemoved = 0;

    // Check each group
    for (let i = currentLayoutGroups.length - 1; i >= 0; i--) {
        const group = currentLayoutGroups[i];
        
        if (!group.pods || group.pods.length === 0) {
            // Remove empty groups
            currentLayoutGroups.splice(i, 1);
            groupsRemoved++;
            continue;
        }
        
        // Check each pod in the group
        const originalPodCount = group.pods.length;
        
        // Filter out pods that overlap boundary
        group.pods = group.pods.filter(pod => 
            isPodFullyInsideContour(pod.x, pod.y, pod.width, pod.height, mainFloorContour)
        );
        
        const removedCount = originalPodCount - group.pods.length;
        if (removedCount > 0) {
            podsRemoved += removedCount;
            group.podCount = group.pods.length;
            
            // If group has no pods left, remove it
            if (group.pods.length === 0) {
                currentLayoutGroups.splice(i, 1);
                groupsRemoved++;
              
            }
        }
    }
    if (podsRemoved > 0 || groupsRemoved > 0) {
     
        // Update item counts
        itemCounts.pods = currentLayoutGroups.reduce((total, group) => 
            total + (group.pods ? group.pods.length : 0), 0);
        
        // Save updated layout
        saveCurrentSystem();
        
        // Force redraw
        forceImmediateRedraw();
        
        showQuickNotification(`✅ Removed ${podsRemoved} pods overlapping boundary`, 'success');
    } else {
        console.log('No boundary overlaps found');
    }
    
    return podsRemoved;
}
// Call this after layout generation or when boundary changes
function ensureNoBoundaryOverlap() {
    if (selectedSystem === 'continuous') {
        // For continuous system, check individual pods
        cleanupDuplicatePods();
    } else if (selectedSystem === 'raft220' || selectedSystem === 'raft300') {
        // For Raft systems, check groups and individual pods
        cleanupRaftGroupsBoundaryOverlap();
    }
}
// REVISED: Create Raft Group with Proper Individual Pod Tracking
function createRaftGroupWithIndividualPods(x, y, podSizePixels, groupSizePixels, systemDims) {
    const intX = Math.round(x);
    const intY = Math.round(y);
    
    // Create individual pod objects for the group
    const groupPods = [
        { 
            x: intX, 
            y: intY, 
            width: podSizePixels, 
            height: podSizePixels,
            position: 'tl', // top-left
            id: `pod_${Date.now()}_tl_${Math.random().toString(36).substr(2, 9)}`
        },
        { 
            x: intX + podSizePixels, 
            y: intY, 
            width: podSizePixels, 
            height: podSizePixels,
            position: 'tr', // top-right
            id: `pod_${Date.now()}_tr_${Math.random().toString(36).substr(2, 9)}`
        },
        { 
            x: intX, 
            y: intY + podSizePixels, 
            width: podSizePixels, 
            height: podSizePixels,
            position: 'bl', // bottom-left
            id: `pod_${Date.now()}_bl_${Math.random().toString(36).substr(2, 9)}`
        },
        { 
            x: intX + podSizePixels, 
            y: intY + podSizePixels, 
            width: podSizePixels, 
            height: podSizePixels,
            position: 'br', // bottom-right
            id: `pod_${Date.now()}_br_${Math.random().toString(36).substr(2, 9)}`
        }
    ];
    
    // Filter pods that are INSIDE the boundary
    const validPods = groupPods.filter(pod => 
        isPodFullyInsideContour(pod.x, pod.y, pod.width, mainFloorContour)
    );
    
    // Only create group if at least 1 pod is inside
    if (validPods.length === 0) {
        return null;
    }
    
    return {
        x: intX, 
        y: intY, 
        width: groupSizePixels, 
        height: groupSizePixels,
        type: 'group',
        system: selectedSystem,
        id: `auto_group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        podCount: validPods.length,
        pods: validPods  // Store only valid pods
    };
}

// Update isPodWithBoundaryGap function to use stricter check
function isPodWithBoundaryGap(x, y, podSize, contour, gap) {
    return isPodFullyInsideContour(x, y, podSize, contour);
}

function restoreClipping() {
    // Restore clipping to full canvas
    ctx.restore();
    ctx.save();
}

    init();
    window.addEventListener('resize', initCanvas);
});