import terrascanSource from '../../backend/aws-lambda/terrascan-analyser.mjs?raw';

export const TERRASCAN_LAMBDA_CODE: string = terrascanSource;
export const TERRASCAN_LAMBDA_ENDPOINT =
  'https://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod/analyser';
