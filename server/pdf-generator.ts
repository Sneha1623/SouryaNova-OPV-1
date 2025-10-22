
import PDFDocument from 'pdfkit';
import { ChartJSNodeCanvas } from 'chartjs-node-canvas';
import type { SensorReading, Recommendation, Prediction } from '../shared/schema';

interface ReportData {
  currentReading: SensorReading;
  recommendations: Recommendation[];
  predictions: any;
  historicalData: SensorReading[];
  costAnalysis: any;
  weatherData: any;
}

export class PDFReportGenerator {
  private chartRenderer: ChartJSNodeCanvas;

  constructor() {
    this.chartRenderer = new ChartJSNodeCanvas({
      width: 800,
      height: 400,
      backgroundColour: 'white'
    });
  }

  async generateReport(data: ReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      this.addHeader(doc);
      this.addExecutiveSummary(doc, data);
      this.addCurrentMetrics(doc, data.currentReading);
      this.addRecommendations(doc, data.recommendations);
      this.addPredictiveAnalysis(doc, data.predictions);
      this.addCostBenefitAnalysis(doc, data.costAnalysis);
      this.addFooter(doc);

      doc.end();
    });
  }

  private addHeader(doc: PDFKit.PDFDocument) {
    doc
      .fontSize(24)
      .fillColor('#1e40af')
      .text('Solar Panel Performance Report', { align: 'center' })
      .moveDown(0.5);

    doc
      .fontSize(12)
      .fillColor('#666666')
      .text(`Generated: ${new Date().toLocaleString('en-IN')}`, { align: 'center' })
      .moveDown(1);

    doc
      .strokeColor('#1e40af')
      .lineWidth(2)
      .moveTo(50, doc.y)
      .lineTo(545, doc.y)
      .stroke()
      .moveDown(1);
  }

  private addExecutiveSummary(doc: PDFKit.PDFDocument, data: ReportData) {
    doc
      .fontSize(16)
      .fillColor('#000000')
      .text('Executive Summary', { underline: true })
      .moveDown(0.5);

    const efficiency = data.currentReading.efficiencyPercent;
    const status = efficiency >= 75 ? 'Optimal' : efficiency >= 50 ? 'Warning' : 'Critical';
    const statusColor = efficiency >= 75 ? '#10b981' : efficiency >= 50 ? '#f59e0b' : '#ef4444';

    doc
      .fontSize(11)
      .fillColor('#333333')
      .text(`Current System Status: `)
      .fillColor(statusColor)
      .text(status, { continued: true })
      .fillColor('#333333')
      .text(` (${efficiency.toFixed(1)}% efficiency)`)
      .moveDown(0.5);

    doc
      .fontSize(11)
      .fillColor('#333333')
      .text(`Energy Output: ${data.currentReading.energyOutput.toFixed(2)} W`)
      .text(`Temperature: ${data.currentReading.temperature.toFixed(1)}°C`)
      .text(`Dust Level: ${data.currentReading.dustLevel.toFixed(1)}/10`)
      .text(`Sunlight Intensity: ${data.currentReading.sunlightIntensity.toFixed(1)} W/m²`)
      .moveDown(1);
  }

  private addCurrentMetrics(doc: PDFKit.PDFDocument, reading: SensorReading) {
    doc
      .fontSize(16)
      .fillColor('#000000')
      .text('Current Performance Metrics', { underline: true })
      .moveDown(0.5);

    const metrics = [
      { label: 'Energy Output', value: `${reading.energyOutput.toFixed(2)} W`, color: '#3b82f6' },
      { label: 'Efficiency', value: `${reading.efficiencyPercent.toFixed(1)}%`, color: reading.efficiencyPercent >= 75 ? '#10b981' : '#f59e0b' },
      { label: 'Temperature', value: `${reading.temperature.toFixed(1)}°C`, color: '#ef4444' },
      { label: 'Dust Level', value: `${reading.dustLevel.toFixed(1)}/10`, color: reading.dustLevel > 7 ? '#ef4444' : '#10b981' },
      { label: 'Tilt Angle', value: `${reading.tiltAngle.toFixed(1)}°`, color: '#8b5cf6' },
      { label: 'Sunlight', value: `${reading.sunlightIntensity.toFixed(1)} W/m²`, color: '#f59e0b' }
    ];

    metrics.forEach((metric, index) => {
      const y = doc.y + (index % 3) * 30;
      const x = 50 + Math.floor(index / 3) * 250;

      doc
        .fontSize(10)
        .fillColor('#666666')
        .text(metric.label, x, y)
        .fontSize(14)
        .fillColor(metric.color)
        .text(metric.value, x, y + 12);
    });

    doc.moveDown(4);
  }

  private addRecommendations(doc: PDFKit.PDFDocument, recommendations: Recommendation[]) {
    doc
      .fontSize(16)
      .fillColor('#000000')
      .text('AI-Powered Recommendations', { underline: true })
      .moveDown(0.5);

    const topRecs = recommendations.slice(0, 5);

    topRecs.forEach((rec, index) => {
      const urgencyColor = rec.urgency === 'high' ? '#ef4444' : rec.urgency === 'medium' ? '#f59e0b' : '#10b981';

      doc
        .fontSize(12)
        .fillColor('#000000')
        .text(`${index + 1}. ${rec.title}`)
        .moveDown(0.3);

      doc
        .fontSize(10)
        .fillColor('#666666')
        .text(rec.description)
        .moveDown(0.3);

      doc
        .fontSize(9)
        .fillColor(urgencyColor)
        .text(`Urgency: ${rec.urgency.toUpperCase()} | Impact Score: ${rec.impactScore}/100`, { oblique: true })
        .moveDown(0.3);

      doc
        .fontSize(9)
        .fillColor('#333333')
        .text(`AI Analysis: ${rec.aiExplanation}`)
        .moveDown(0.8);
    });

    doc.moveDown(0.5);
  }

  private addPredictiveAnalysis(doc: PDFKit.PDFDocument, predictions: any) {
    doc.addPage();
    doc
      .fontSize(16)
      .fillColor('#000000')
      .text('7-Day Efficiency Forecast', { underline: true })
      .moveDown(0.5);

    if (predictions?.forecast) {
      predictions.forecast.forEach((day: any, index: number) => {
        const date = new Date(day.date).toLocaleDateString('en-IN');
        const efficiency = day.efficiency;
        const color = efficiency >= 75 ? '#10b981' : efficiency >= 50 ? '#f59e0b' : '#ef4444';

        doc
          .fontSize(10)
          .fillColor('#333333')
          .text(`Day ${index + 1} (${date}): `)
          .fillColor(color)
          .text(`${efficiency.toFixed(1)}% efficiency`, { continued: true })
          .fillColor('#666666')
          .text(` (confidence: ${day.confidence.toFixed(1)}%)`)
          .moveDown(0.3);
      });
    }

    doc.moveDown(1);

    const riskColor = predictions?.degradationRisk === 'high' ? '#ef4444' : 
                      predictions?.degradationRisk === 'medium' ? '#f59e0b' : '#10b981';

    doc
      .fontSize(12)
      .fillColor('#000000')
      .text('Degradation Risk Assessment')
      .moveDown(0.3);

    doc
      .fontSize(11)
      .fillColor(riskColor)
      .text(`Risk Level: ${predictions?.degradationRisk?.toUpperCase() || 'N/A'}`)
      .moveDown(0.5);

    doc
      .fontSize(10)
      .fillColor('#333333')
      .text(`Next Recommended Cleaning: ${new Date(predictions?.nextCleaningDate).toLocaleDateString('en-IN')}`)
      .text(`Estimated Recovery: ${predictions?.estimatedRecovery?.toFixed(1)}%`)
      .moveDown(1);
  }

  private addCostBenefitAnalysis(doc: PDFKit.PDFDocument, costAnalysis: any) {
    doc
      .fontSize(16)
      .fillColor('#000000')
      .text('Cost-Benefit Analysis', { underline: true })
      .moveDown(0.5);

    if (costAnalysis?.monthlyAnalysis) {
      const analysis = costAnalysis.monthlyAnalysis;

      doc
        .fontSize(11)
        .fillColor('#333333')
        .text(`Potential Monthly Revenue: ₹${analysis.potentialRevenue.toFixed(2)}`)
        .text(`Actual Monthly Revenue: ₹${analysis.actualRevenue.toFixed(2)}`)
        .fillColor('#ef4444')
        .text(`Energy Loss: ₹${analysis.energyLoss.toFixed(2)}`)
        .fillColor('#333333')
        .text(`Cleaning Cost: ₹${analysis.cleaningCost.toFixed(2)}`)
        .fillColor('#10b981')
        .text(`Net Monthly Savings: ₹${analysis.netSavings.toFixed(2)}`)
        .fillColor('#3b82f6')
        .text(`ROI on Maintenance: ${analysis.roi}%`)
        .moveDown(1);
    }

    if (costAnalysis?.recommendations) {
      doc
        .fontSize(10)
        .fillColor('#666666')
        .text(`Optimal Cleaning Frequency: ${costAnalysis.recommendations.optimalCleaningFrequency}x per month`)
        .fillColor('#10b981')
        .text(`Estimated Annual Savings: ₹${costAnalysis.recommendations.estimatedAnnualSavings.toFixed(2)}`)
        .moveDown(1);
    }
  }

  private addFooter(doc: PDFKit.PDFDocument) {
    doc
      .fontSize(8)
      .fillColor('#999999')
      .text('Report generated by Solar Optimizer AI System | Powered by Machine Learning', 50, 750, {
        align: 'center'
      });
  }
}

export const pdfGenerator = new PDFReportGenerator();
