# Sensor Variables - Quick Reference

## All 14 Sensor Variables Your Application Reads

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SOLAR PANEL SENSOR VARIABLES                     │
└─────────────────────────────────────────────────────────────────────┘

1. energyOutput          [Watts]           0-500W       Power from panel
2. sunlightIntensity     [W/m²]            0-1000       Light on panel  
3. temperature           [°C]              15-50        Panel heat
4. dustLevel             [Scale 0-10]      0-10         Dust buildup
5. dustStatus            [String]          CLEAN/DUSTY  Dust state
6. tiltAngle             [Degrees]         0-90         Panel angle
7. efficiencyPercent     [%]               0-100        Efficiency
8. currentLevelMA        [Milliamps]       0-1000       Current draw (INA219)
9. powerOutputMW         [Milliwatts]      0-1000000    Power in mW
10. overload             [Boolean]         true/false   Overcurrent (>800mA)
11. sweepEnable          [Boolean]         true/false   Cleaning servo status
12. autoMode             [Boolean]         true/false   Auto mode enabled
13. voltage              [Volts]           48V          System voltage
14. ldr_diff             [LDR Raw]         0-4095       LDR sensor value

┌─────────────────────────────────────────────────────────────────────┐
│                    WHERE THESE COME FROM                            │
└─────────────────────────────────────────────────────────────────────┘

ESP32 HARDWARE SENSORS:
  - INA219           → currentLevelMA, powerOutputMW (current/power)
  - LDR + LM393      → dustLevel, dustStatus (dust detection)
  - Temperature      → temperature (built-in or external sensor)
  - Servo            → sweepEnable (cleaning servo control)

SOFTWARE CALCULATIONS:
  - energyOutput     = Based on sunlightIntensity × efficiency
  - efficiencyPercent = energyOutput / maxPossibleOutput × 100
  - overload         = currentLevelMA > 800mA ? true : false
  - autoMode         = Always true in our simulation

ASSUMED VALUES:
  - voltage          = 48V (fixed, or read from INA219)
  - tiltAngle        = 32° (or from servo position sensor)

┌─────────────────────────────────────────────────────────────────────┐
│                  WHAT GETS SENT TO AWS LAMBDA                       │
└─────────────────────────────────────────────────────────────────────┘

When you click "Get AI Recommendations", the app sends:

{
  "voltage": 48,                    // System voltage
  "ldr_diff": 2500,                 // Raw LDR sensor (0-4095)
  "dustLevel": 7.5,                 // Normalized (0-10)
  "dustStatus": "DUSTY / NIGHT",    // From ESP32 logic
  "efficiency": 65,                 // Efficiency %
  "temperature": 42,                // Panel temp °C
  "energyOutput": 150,              // Power in W
  "sunlightIntensity": 850,         // Light W/m²
  "currentLevelMA": 450,            // Current mA (INA219)
  "powerOutputMW": 150000,          // Power mW
  "overload": false,                // Protection status
  "sweepEnable": true,              // Servo status
  "autoMode": true,                 // Auto mode
  "tiltAngle": 32                   // Tilt degrees
}

┌─────────────────────────────────────────────────────────────────────┐
│              HOW TO SET UP YOUR AWS LAMBDA                          │
└─────────────────────────────────────────────────────────────────────┘

STEP 1: Get HuggingFace API Key
  1. Visit: https://huggingface.co/settings/tokens
  2. Create FREE account (if needed)
  3. Click "New Token"
  4. Copy your token (looks like: hf_xxxxxxxxxxxxx)

STEP 2: Update Lambda Function
  1. Go to AWS Lambda Console
  2. Find function: "SouryaNova-Brain"
  3. Go to Configuration → Environment variables
  4. Add: HF_API_KEY = hf_xxxxxxxxxxxxx
  5. Click Save and Deploy

STEP 3: Replace Lambda Code
  Use the code from: AWS_LAMBDA_INTEGRATION_GUIDE.md
  Option 1: HuggingFace Mistral 7B (recommended for start)
  Option 2: AWS Bedrock Claude (advanced, no API key needed)

STEP 4: Test in Your App
  1. Open: /ai-recommendations page
  2. Click: "Get AI Recommendations from AWS Lambda"
  3. Wait for response
  4. View AI advice in real-time

┌─────────────────────────────────────────────────────────────────────┐
│                    LAMBDA CODE TEMPLATE                             │
└─────────────────────────────────────────────────────────────────────┘

Copy and paste into AWS Lambda editor:

```python
import json
import urllib.request
import os

HF_API_KEY = os.environ.get('HF_API_KEY', '')
HF_MODEL_URL = "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2"

def lambda_handler(event, context):
    try:
        body = json.loads(event.get('body', '{}'))
        
        # Extract sensor variables
        voltage = body.get('voltage', 48)
        dustLevel = body.get('dustLevel', 0)
        efficiency = body.get('efficiency', 85)
        temperature = body.get('temperature', 30)
        energyOutput = body.get('energyOutput', 0)
        sunlightIntensity = body.get('sunlightIntensity', 0)
        currentLevelMA = body.get('currentLevelMA', 0)
        powerOutputMW = body.get('powerOutputMW', 0)
        overload = body.get('overload', False)
        dustStatus = body.get('dustStatus', 'UNKNOWN')
        
        # Build AI prompt with all sensor data
        prompt = f"""Solar Panel Expert: Analyze this panel and give recommendations.

POWER GENERATION:
- Voltage: {voltage}V
- Energy Output: {energyOutput}W
- Power: {powerOutputMW}mW
- Current: {currentLevelMA}mA
- Efficiency: {efficiency}%

ENVIRONMENTAL:
- Temperature: {temperature}°C
- Sunlight: {sunlightIntensity} W/m²

MAINTENANCE:
- Dust Level: {dustLevel}/10
- Dust Status: {dustStatus}
- Overload: {'YES' if overload else 'NO'}

Provide: 1) System health 2) Actions needed 3) Tips"""

        headers = {"Authorization": f"Bearer {HF_API_KEY}"}
        payload = {"inputs": prompt}
        
        req = urllib.request.Request(
            HF_MODEL_URL,
            headers=headers,
            data=json.dumps(payload).encode('utf-8')
        )
        
        with urllib.request.urlopen(req) as response:
            ai_text = json.loads(response.read())[0]["generated_text"]
        
        return {
            'statusCode': 200,
            'body': json.dumps({'advice': ai_text})
        }
    except Exception as e:
        return {
            'statusCode': 500,
            'body': json.dumps({'error': str(e)})
        }
```

┌─────────────────────────────────────────────────────────────────────┐
│                  TESTING YOUR SETUP                                 │
└─────────────────────────────────────────────────────────────────────┘

Test with curl:
```bash
curl -X POST https://b32srcnf7k.execute-api.ap-southeast-2.amazonaws.com/default/SouryaNova-Brain \
  -H "Content-Type: application/json" \
  -d '{
    "voltage": 48,
    "dustLevel": 7.5,
    "efficiency": 65,
    "temperature": 42,
    "energyOutput": 150,
    "sunlightIntensity": 850,
    "currentLevelMA": 450,
    "powerOutputMW": 150000,
    "overload": false,
    "dustStatus": "DUSTY / NIGHT"
  }'
```

Expected response:
```json
{
  "statusCode": 200,
  "body": "{\"advice\": \"AI-generated recommendation text here...\"}"
}
```

