import jsPDF from "jspdf";
import html2canvas from "html2canvas";

// generatePDF accepts either:
// - a ref-like object with `.current` pointing to an Element
// - an HTML string containing the content to render
const generatePDF = async (source) => {
  try {
    let element = null;

    // If caller passed a ref-like object, use its current
    if (source && source.current) element = source.current;

    // If caller passed an HTML string, create a temporary offscreen container
    let tempEl = null;
    if (typeof source === 'string') {
      tempEl = document.createElement('div');
      // Position offscreen so it doesn't affect layout but remains renderable
      // Width set to desktop screen width for full-width PDF rendering
      tempEl.style.position = 'absolute';
      tempEl.style.left = '-9999px';
      tempEl.style.top = '0';
      tempEl.style.width = '1400px';
      tempEl.style.maxWidth = '1400px';
      tempEl.style.pointerEvents = 'none';
      tempEl.style.visibility = 'visible';
      tempEl.style.opacity = '1';
      tempEl.style.display = 'block';
      tempEl.style.background = '#ffffff';
      tempEl.style.margin = '0';
      tempEl.style.padding = '0';
      tempEl.innerHTML = source;
      document.body.appendChild(tempEl);
      element = tempEl;
    }

    if (!element) throw new Error('No element or HTML provided to generatePDF');

    // Wait for any images inside the element to finish loading (especially inline base64 chart)
    const imgs = Array.from(element.querySelectorAll('img'));
    await Promise.all(imgs.map(img => {
      if (img.complete) return Promise.resolve();
      return new Promise(res => {
        img.addEventListener('load', res);
        img.addEventListener('error', res);
      });
    }));

    // Convert HTML section to canvas. Scale 1.5 for A4 width match, use CORS and white background.
    const canvas = await html2canvas(element, { 
      scale: 1.5, 
      useCORS: true, 
      backgroundColor: '#ffffff',
      allowTaint: true,
      logging: false,
      width: element.scrollWidth || element.offsetWidth,
      windowHeight: element.scrollHeight || element.offsetHeight
    });
    const contentImg = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();  // 210mm for A4
    const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm for A4
    const pageMargin = 5; // 5mm margins for full-width effect
    const usableWidth = pdfWidth - (pageMargin * 2);
    
    // Calculate the content height in mm based on canvas aspect ratio
    const contentHeightMM = (canvas.height * usableWidth) / canvas.width;
    
    // If content fits on one page, add it directly
    if (contentHeightMM <= (pdfHeight - pageMargin * 2)) {
      pdf.addImage(contentImg, "PNG", pageMargin, pageMargin, usableWidth, contentHeightMM);
    } else {
      // Content spans multiple pages - split canvas across pages with consistent sizing
      const canvasWidth = canvas.width;
      const canvasHeight = canvas.height;
      
      // Calculate pixels per mm (based on scale factor and resolution)
      const pixelsPerMM = canvasWidth / usableWidth;
      const pageHeightPixels = (pdfHeight - pageMargin * 2) * pixelsPerMM;
      
      let currentY = 0;
      let pageNum = 0;
      
      while (currentY < canvasHeight) {
        if (pageNum > 0) pdf.addPage();
        
        const sliceHeight = Math.min(pageHeightPixels, canvasHeight - currentY);
        const tmp = document.createElement('canvas');
        tmp.width = canvasWidth;
        tmp.height = sliceHeight;
        const ctx = tmp.getContext('2d');
        ctx.drawImage(canvas, 0, currentY, canvasWidth, sliceHeight, 0, 0, canvasWidth, sliceHeight);
        
        const sliceImg = tmp.toDataURL("image/png");
        const sliceHeightMM = (sliceHeight * usableWidth) / canvasWidth;
        pdf.addImage(sliceImg, "PNG", pageMargin, pageMargin, usableWidth, sliceHeightMM);
        
        currentY += sliceHeight;
        pageNum++;
      }
    }

    pdf.save("report.pdf");
    // cleanup temporary element
    if (tempEl && tempEl.parentNode) tempEl.parentNode.removeChild(tempEl);
  } catch (e) {
    console.error("PDF ERROR:", e);
  }
};

export default generatePDF;
