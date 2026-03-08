# AWS Lambda Integration Guide - Complete Sensor Data Variables

## All Sensor Variables Available in Your Application

### 1. Energy & Power Variables
| Variable | Type | Range | Description | Unit |
|----------|------|-------|-------------|------|
| `energyOutput` | number | 0-500+ | Real-time power generation from panel | Watts (W) |
| `powerOutputMW` | number | 0-1000+ | Power converted to milliwatts | Milliwatts (mW) |
| `currentLevelMA` | number | 0-1000+ | Current flowing through panel (ESP32: INA219) | Milliamps (mA) |

### 2. Environmental Variables
| Variable | Type | Range | Description | Unit |
|----------|------|-------|-------------|------|
| `temperature` | number | 15-50 | Panel operating temperature | Celsius (°C) |
| `sunlightIntensity` | number | 0-1000+ | Light falling on panel (ESP32: LDR + LM393) | W/m² |
| `dustLevel` | number | 0-10 | Amount of dust/dirt accumulated on panel | Scale 0-10 |
| `dustStatus` | string | "CLEAN / DAY" or "DUSTY / NIGHT" | Dust detection status from ESP32 LDR | Status |

### 3. Mechanical Variables (ESP32 Servo Control)
| Variable | Type | Range | Description | Unit |
|----------|------|-------|-------------|------|
| `tiltAngle` | number | 0-90 | Panel tilt/inclination angle | Degrees (°) |
| `sweepEnable` | boolean | true/false | Cleaning servo activation status | Boolean |

### 4. Protection & Mode Variables
| Variable | Type | Range | Description | Unit |
|----------|------|-------|-------------|------|
| `currentLevelMA` | number | 0-1000+ | Current (for overload protection) | mA |
| `overload` | boolean | true/false | Overload protection triggered (INA219 > 800mA) | Boolean |
| `autoMode` | boolean | true/false | Auto mode enabled on ESP32 | Boolean |

### 5. Efficiency Variables
| Variable | Type | Range | Description | Unit |
|----------|------|-------|-------------|------|
| `efficiencyPercent` | number | 0-100 | Panel efficiency percentage | Percentage (%) |

---

## Data Currently Sent to AWS Lambda

**Frontend sends (from `/api/ai/lambda-advice`):**
```javascript
{
  voltage: 48,                              // System voltage (48V assumed)
  ldr_diff: dustLevel * 100,                // LDR value (0-4095)
  dustLevel: dustLevel,                     // Dust level (0-10)
  efficiency: efficiencyPercent,            // Efficiency %
  temperature: temperature                  // Temperature °C
}
```

---

## Updated AWS Lambda Code - Full Integration

### Option 1: Using HuggingFace Mistral AI (Your Current Setup)

```python
import json
import urllib.request
import os

# Get FREE key from https://huggingface.co/settings/tokens
HF_API_KEY = os.environ.get('HF_API_KEY', '')
HF_MODEL_URL = "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2"

def lambda_handler(event, context):
    """
    AWS Lambda handler for solar panel AI recommendations
    
    Expected request body:
    {
        "voltage": 48,
        "ldr_diff": 100-4095,
        "dustLevel": 0-10,
        "efficiency": 0-100,
        "temperature": 15-50,
        "energyOutput": 0-500,
        "sunlightIntensity": 0-1000,
        "currentLevelMA": 0-1000,
        "powerOutputMW": 0-1000,
        "overload": true/false,
        "sweepEnable": true/false,
        "autoMode": true/false,
        "dustStatus": "CLEAN / DAY" or "DUSTY / NIGHT",
        "tiltAngle": 0-90
    }
    """
    
    try:
        body = json.loads(event.get('body', '{}'))
        
        # Extract all available sensor data
        voltage = body.get('voltage', 48)
        ldr_diff = body.get('ldr_diff', 0)
        dustLevel = body.get('dustLevel', 0)
        efficiency = body.get('efficiency', 85)
        temperature = body.get('temperature', 30)
        energyOutput = body.get('energyOutput', 0)
        sunlightIntensity = body.get('sunlightIntensity', 0)
        currentLevelMA = body.get('currentLevelMA', 0)
        powerOutputMW = body.get('powerOutputMW', 0)
        overload = body.get('overload', False)
        sweepEnable = body.get('sweepEnable', False)
        autoMode = body.get('autoMode', True)
        dustStatus = body.get('dustStatus', 'UNKNOWN')
        tiltAngle = body.get('tiltAngle', 32)
        
        # Build comprehensive prompt for Mistral AI
        prompt = f"""You are a solar panel monitoring expert. Analyze this solar panel data and provide actionable recommendations:

PANEL STATUS:
- Voltage: {voltage}V
- Energy Output: {energyOutput}W
- Sunlight Intensity: {sunlightIntensity} W/m²
- Panel Temperature: {temperature}°C
- Efficiency: {efficiency}%
- Tilt Angle: {tiltAngle}°

DUST & CLEANING STATUS:
- Dust Level: {dustLevel}/10
- LDR Reading: {ldr_diff} (0-4095)
- Dust Status: {dustStatus}
- Cleaning Servo Enabled: {sweepEnable}

CURRENT & POWER MANAGEMENT:
- Current Draw: {currentLevelMA}mA
- Power Output: {powerOutputMW}mW
- Overload Protection: {'TRIGGERED' if overload else 'NORMAL'}
- Auto Mode: {'ENABLED' if autoMode else 'DISABLED'}

Based on this data, provide:
1. Current system health assessment
2. Specific actions needed (cleaning, maintenance, adjustments)
3. Performance optimization tips
4. Any warnings or issues detected

Keep response concise but actionable."""

        headers = {"Authorization": f"Bearer {HF_API_KEY}"}
        payload = {"inputs": prompt}
        
        req = urllib.request.Request(
            HF_MODEL_URL, 
            headers=headers, 
            data=json.dumps(payload).encode('utf-8')
        )
        
        with urllib.request.urlopen(req) as response:
            ai_text = json.loads(response.read().decode("utf-8"))[0]["generated_text"]
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'advice': ai_text,
                'source': 'AWS-Lambda-Mistral-7B',
                'timestamp': str(datetime.datetime.now())
            })
        }
        
    except Exception as e:
        import traceback
        print(f"Error: {str(e)}")
        print(traceback.format_exc())
        
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e),
                'source': 'AWS-Lambda-Error'
            })
        }
```

### Option 2: Using AWS Bedrock (Alternative - No External API Needed)

```python
import json
import boto3
import os
import datetime

bedrock_client = boto3.client('bedrock-runtime', region_name='ap-southeast-2')

def lambda_handler(event, context):
    """
    AWS Lambda handler using AWS Bedrock (Claude AI)
    No external API key needed - uses AWS credentials
    """
    
    try:
        body = json.loads(event.get('body', '{}'))
        
        # Extract sensor data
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
        tiltAngle = body.get('tiltAngle', 32)
        
        # Build prompt
        prompt = f"""You are a solar panel monitoring expert. Analyze this solar panel data and provide actionable recommendations:

PANEL STATUS:
- Voltage: {voltage}V
- Energy Output: {energyOutput}W
- Sunlight Intensity: {sunlightIntensity} W/m²
- Panel Temperature: {temperature}°C
- Efficiency: {efficiency}%

DUST & CLEANING:
- Dust Level: {dustLevel}/10
- Dust Status: {dustStatus}

POWER MANAGEMENT:
- Current: {currentLevelMA}mA
- Power: {powerOutputMW}mW
- Overload: {overload}

Provide: 1) Health status 2) Actions needed 3) Optimization tips. Be concise."""

        # Call Bedrock (using Anthropic Claude)
        response = bedrock_client.invoke_model(
            modelId='anthropic.claude-3-sonnet-20240229-v1:0',
            body=json.dumps({
                "anthropic_version": "bedrock-2023-06-01",
                "max_tokens": 256,
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            })
        )
        
        result_body = json.loads(response['body'].read())
        advice = result_body['content'][0]['text']
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'advice': advice,
                'source': 'AWS-Bedrock-Claude',
                'timestamp': str(datetime.datetime.now())
            })
        }
        
    except Exception as e:
        import traceback
        print(f"Error: {str(e)}")
        print(traceback.format_exc())
        
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e),
                'source': 'AWS-Lambda-Error'
            })
        }
```

---

## How to Use in Your Application

### Step 1: Update Frontend to Send All Variables

**File: `client/src/pages/ai-recommendations.tsx` (Line ~41)**

```typescript
const response = await apiRequest("POST", "/api/ai/lambda-advice", {
  voltage: 48,
  ldr_diff: Math.max(0, (currentReading.dustLevel || 0) * 100),
  dustLevel: currentReading.dustLevel || 0,
  efficiency: currentReading.efficiencyPercent || 85,
  temperature: currentReading.temperature || 30,
  energyOutput: currentReading.energyOutput || 0,
  sunlightIntensity: currentReading.sunlightIntensity || 0,
  currentLevelMA: currentReading.currentLevelMA || 0,
  powerOutputMW: currentReading.powerOutputMW || 0,
  overload: currentReading.overload || false,
  sweepEnable: currentReading.sweepEnable || false,
  autoMode: currentReading.autoMode || true,
  dustStatus: currentReading.dustStatus || 'UNKNOWN',
  tiltAngle: currentReading.tiltAngle || 32,
});
```

### Step 2: Update Backend Lambda Call

**File: `server/routes.ts` (Line ~1055)**

The backend will forward all these variables automatically to Lambda.

### Step 3: Deploy Lambda Code

**Using HuggingFace (Recommended for Start):**
1. Go to AWS Lambda Console
2. Create new function "SouryaNova-Brain"
3. Replace code with Option 1 above
4. Set Environment Variables:
   - `HF_API_KEY` = your HuggingFace token from https://huggingface.co/settings/tokens
5. Deploy

**Using AWS Bedrock (Advanced):**
1. Enable AWS Bedrock in your account
2. Use Option 2 code
3. No API keys needed - uses AWS IAM roles

### Step 4: Test the Integration

Visit `/ai-recommendations` page and click "Get AI Recommendations from AWS Lambda"

---

## Variable Mapping Reference

```
Frontend Sensor Data → Lambda Request Body → Prompt to AI Model → Response

dustLevel (0-10)              →  dustLevel, ldr_diff        → Determines cleaning urgency
temperature (°C)              →  temperature                 → Heat management recommendations
efficiency (%)                →  efficiency                  → Performance assessment
energyOutput (W)              →  energyOutput                → Power generation status
sunlightIntensity (W/m²)      →  sunlightIntensity           → Light availability analysis
currentLevelMA (mA)           →  currentLevelMA              → Electrical safety (overload check)
powerOutputMW (mW)            →  powerOutputMW               → Power management
overload (bool)               →  overload                    → Alerts if current > 800mA
tiltAngle (°)                 →  tiltAngle                   → Angle optimization suggestions
dustStatus (string)           →  dustStatus                  → CLEAN vs DUSTY determination
sweepEnable (bool)            →  sweepEnable                 → Cleaning servo status
autoMode (bool)               →  autoMode                    → Manual vs Auto mode
voltage (V)                   →  voltage                     → System voltage (assumed 48V)
```

---

## Testing with curl

```bash
# Test the Lambda endpoint directly
curl -X POST https://b32srcnf7k.execute-api.ap-southeast-2.amazonaws.com/default/SouryaNova-Brain \
  -H "Content-Type: application/json" \
  -d '{
    "voltage": 48,
    "ldr_diff": 2500,
    "dustLevel": 7.5,
    "efficiency": 65,
    "temperature": 42,
    "energyOutput": 150,
    "sunlightIntensity": 850,
    "currentLevelMA": 450,
    "powerOutputMW": 150000,
    "overload": false,
    "sweepEnable": true,
    "autoMode": true,
    "dustStatus": "DUSTY / NIGHT",
    "tiltAngle": 32
  }'

# Test through your app
curl -X POST http://localhost:5000/api/ai/lambda-advice \
  -H "Content-Type: application/json" \
  -d '{
    "voltage": 48,
    "ldr_diff": 2500,
    "dustLevel": 7.5,
    "efficiency": 65,
    "temperature": 42
  }'
```

---

## Environment Variables Setup

In your AWS Lambda environment OR Replit secrets, add:

```
HF_API_KEY=hf_xxxxxxxxxxxxxxxxxxxxx
AWS_LAMBDA_URL=https://b32srcnf7k.execute-api.ap-southeast-2.amazonaws.com/default/SouryaNova-Brain
```

Or in AWS Lambda Console:
1. Go to Configuration → Environment variables
2. Add `HF_API_KEY` = your token
3. Save and redeploy

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| 401 Unauthorized | Check HF_API_KEY in Lambda environment variables |
| 500 Internal Error | Check CloudWatch logs in AWS Lambda console |
| Empty response | Ensure HuggingFace model is not busy, wait 30 seconds |
| "No sensor data" | Dashboard must fetch stats first, wait 2 seconds |

---

## What Each Variable Tells the AI

- **dustLevel**: If > 7, recommend immediate cleaning
- **temperature**: If > 35°C, suggest cooling/ventilation
- **efficiency**: If < 60%, recommend system inspection
- **currentLevelMA**: If > 800mA, overload protection active
- **sunlightIntensity**: If < 200, expect lower output
- **tiltAngle**: Used to optimize seasonal positioning
