import React, { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Download, Undo } from 'lucide-react';

interface ParsedRow {
  rowIndex: number;
  order_id: string;
  Discount_code: string;
  Coach: string;
  BDM: string;
  Name_of_the_Coach: string;
  Name_of_the_BDM: string;
  Date: string;
  Month: string;
  Customer_Name: string;
  Customer_Mobile: string;
  amount: number;
  errors: string[];
  isValid: boolean;
}

interface ImportResult {
  inserted: number;
  skipped: number;
  errors: number;
  errorRows: Array<{
    rowIndex: number;
    data: ParsedRow;
    reason: string;
  }>;
}

const SalesUpload: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [previewData, setPreviewData] = useState<ParsedRow[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [step, setStep] = useState<'upload' | 'preview' | 'complete'>('upload');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDryRun, setIsDryRun] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const { toast } = useToast();

  // Get current user
  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        // Get user details from login table
        const { data: userData } = await supabase
          .from('tbl_login')
          .select('id, username, user_role')
          .eq('username', session.user.email)
          .single();
        
        if (userData) {
          setCurrentUser(userData);
        }
      }
    };
    getCurrentUser();
  }, []);

  const validateRow = (row: any, rowIndex: number): ParsedRow => {
    const errors: string[] = [];
    
    // Trim all text fields
    const trimmedRow = {
      order_id: (row[0] || '').toString().trim(),
      Discount_code: (row[1] || '').toString().trim(),
      Coach: (row[2] || '').toString().trim(),
      BDM: (row[3] || '').toString().trim(),
      Name_of_the_Coach: (row[4] || '').toString().trim(),
      Name_of_the_BDM: (row[5] || '').toString().trim(),
      Date: (row[6] || '').toString().trim(),
      Month: (row[7] || '').toString().trim(),
      Customer_Name: (row[8] || '').toString().trim(),
      Customer_Mobile: (row[9] || '').toString().trim(),
      amount: 0
    };

    // Validate required fields
    if (!trimmedRow.order_id) {
      errors.push('Order ID is required');
    }
    if (!trimmedRow.Date) {
      errors.push('Date is required');
    }

    // Validate required customer fields
    if (!trimmedRow.Customer_Name) {
      errors.push('Customer Name is required');
    }
    if (!trimmedRow.Customer_Mobile) {
      errors.push('Customer Mobile is required');
    }

    // Validate and parse amount
    const amountStr = (row[10] || '').toString().trim();
    if (!amountStr) {
      errors.push('Order value is required');
    } else {
      const amount = parseFloat(amountStr.replace(/[^\d.-]/g, ''));
      if (isNaN(amount) || amount < 0) {
        errors.push('Invalid order value');
      } else {
        trimmedRow.amount = Math.round(amount * 100) / 100; // Two decimal places
      }
    }

    // Date is treated as text, no validation needed

    return {
      rowIndex,
      ...trimmedRow,
      errors,
      isValid: errors.length === 0
    };
  };

  const parseExcelFile = useCallback((file: File) => {
    setIsUploading(true);
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        // Skip header row and empty rows
        const dataRows = jsonData.slice(1).filter((row: any) => 
          row && row.some((cell: any) => cell !== null && cell !== undefined && cell !== '')
        );

        if (dataRows.length > 50000) {
          toast({
            title: "File too large",
            description: "Maximum 50,000 rows allowed per upload.",
            variant: "destructive"
          });
          setIsUploading(false);
          return;
        }

        const parsed = dataRows.map((row: any, index: number) => {
          console.log('Row data for debugging:', row);
          console.log('Row length:', row.length);
          console.log('Amount value at index 10:', row[10]);
          const validatedRow = validateRow(row, index + 2);
          console.log('Validated row:', validatedRow);
          return validatedRow;
        });

        setParsedData(parsed);
        setPreviewData(parsed.slice(0, 10));
        setStep('preview');
        
        toast({
          title: "File parsed successfully",
          description: `Found ${parsed.length} rows. Showing preview of first 10 rows.`
        });
      } catch (error) {
        console.error('Error parsing file:', error);
        toast({
          title: "Error parsing file",
          description: "Please ensure the file is a valid Excel file (.xlsx or .xls).",
          variant: "destructive"
        });
      }
      setIsUploading(false);
    };

    reader.readAsArrayBuffer(file);
  }, [toast]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    // Validate file size (10MB)
    if (selectedFile.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB.",
        variant: "destructive"
      });
      return;
    }

    // Validate file type
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    
    if (!validTypes.includes(selectedFile.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload an Excel file (.xlsx or .xls).",
        variant: "destructive"
      });
      return;
    }

    setFile(selectedFile);
    parseExcelFile(selectedFile);
  };

  const performImport = async (dryRun: boolean = false) => {
    setIsImporting(true);
    setImportProgress(0);

    const result: ImportResult = {
      inserted: 0,
      skipped: 0,
      errors: 0,
      errorRows: []
    };

    let processed = 0;
    let uploadHistoryId: number | null = null;

    // Save upload history first and get the ID if not dry run
    if (!dryRun && file && currentUser) {
      try {
        const { data: historyData, error: historyError } = await (supabase as any)
          .from('tbl_sales_upload_history')
          .insert({
            excel_name: file.name,
            uploaded_by: currentUser.username,
            uploaded_by_id: currentUser.id.toString(),
            uploaded_status: 1
          })
          .select('id')
          .single();
        
        if (historyError) {
          console.error('Error saving upload history:', historyError);
          toast({
            title: "Error",
            description: "Failed to save upload history.",
            variant: "destructive"
          });
          setIsImporting(false);
          return;
        }
        
        uploadHistoryId = historyData?.id;
        console.log('Upload history saved with ID:', uploadHistoryId);
      } catch (error) {
        console.error('Error saving upload history:', error);
        toast({
          title: "Error",
          description: "Failed to save upload history.",
          variant: "destructive"
        });
        setIsImporting(false);
        return;
      }
    }

    for (const row of parsedData) {
      processed++;
      setImportProgress(Math.round((processed / parsedData.length) * 100));

      if (!row.isValid) {
        result.errors++;
        result.errorRows.push({
          rowIndex: row.rowIndex,
          data: row,
          reason: row.errors.join(', ')
        });
        continue;
      }

      // Check for duplicates and process customer
      if (!dryRun) {
        try {
          // Check if order_id already exists
          const { data: existingOrders, error: checkError } = await (supabase as any)
            .from('tbl_sales')
            .select('order_id')
            .eq('order_id', row.order_id);

          if (checkError) {
            result.errors++;
            result.errorRows.push({
              rowIndex: row.rowIndex,
              data: row,
              reason: `Database error: ${checkError.message}`
            });
            continue;
          }

          if (existingOrders && existingOrders.length > 0) {
            result.skipped++;
            result.errorRows.push({
              rowIndex: row.rowIndex,
              data: row,
              reason: 'Duplicate order_id'
            });
            continue;
          }

          // Check if customer exists
          let customerId = null;
          const { data: existingCustomer, error: customerCheckError } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('customer_name', row.Customer_Name)
            .eq('customer_mobile_number', row.Customer_Mobile)
            .maybeSingle();

          if (customerCheckError) {
            result.errors++;
            result.errorRows.push({
              rowIndex: row.rowIndex,
              data: row,
              reason: `Customer check error: ${customerCheckError.message}`
            });
            continue;
          }

          if (existingCustomer) {
            customerId = existingCustomer.id;
          } else {
            // Create new customer
            let coachId = null;
            let coachRefId = null;
            let bdmId = null;
            let bdmRefId = null;

            // Get coach ID if coach code exists
            if (row.Coach) {
              const { data: coachData, error: coachError } = await supabase
                .from('tbl_coach_details')
                .select('login_id, id')
                .eq('coach_code', row.Coach)
                .maybeSingle();

              if (coachError) {
                result.errors++;
                result.errorRows.push({
                  rowIndex: row.rowIndex,
                  data: row,
                  reason: `Coach lookup error: ${coachError.message}`
                });
                continue;
              }

              if (coachData) {
                coachId = coachData.login_id;
                coachRefId = coachData.id;
              }
            }

            // Get BDM ID if BDM code exists
            if (row.BDM) {
              const { data: bdmData, error: bdmError } = await supabase
                .from('tbl_bdm_details')
                .select('login_id, id')
                .eq('bdm_code', row.BDM)
                .maybeSingle();

              if (bdmError) {
                result.errors++;
                result.errorRows.push({
                  rowIndex: row.rowIndex,
                  data: row,
                  reason: `BDM lookup error: ${bdmError.message}`
                });
                continue;
              }

              if (bdmData) {
                bdmId = bdmData.login_id;
                bdmRefId = bdmData.id;
              }
            }

            // Generate customer code
            const { data: lastCustomer, error: lastCustomerError } = await supabase
              .from('tbl_customer')
              .select('customer_code')
              .order('id', { ascending: false })
              .limit(1)
              .maybeSingle();

            let nextCustomerCode = 'CUST001';
            if (!lastCustomerError && lastCustomer?.customer_code) {
              const lastCode = lastCustomer.customer_code;
              const lastNumber = parseInt(lastCode.replace(/\D/g, ''));
              nextCustomerCode = `CUST${String(lastNumber + 1).padStart(3, '0')}`;
            }

            // Insert new customer
            const { data: newCustomer, error: customerInsertError } = await supabase
              .from('tbl_customer')
              .insert({
                customer_name: row.Customer_Name,
                customer_address: '',
                customer_age: null,
                customer_mobile_number: row.Customer_Mobile,
                customer_targetted_wellness_support: '',
                status: 1,
                added_by: 0,
                customer_code: nextCustomerCode,
                coach_id: coachId,
                coach_code: row.Coach || '',
                reff_coach_id: coachRefId,
                bdm_id: bdmId,
                bdm_code: row.BDM || '',
                reff_bdm_id: bdmRefId
              })
              .select('id')
              .single();

            if (customerInsertError) {
              result.errors++;
              result.errorRows.push({
                rowIndex: row.rowIndex,
                data: row,
                reason: `Customer insert error: ${customerInsertError.message}`
              });
              continue;
            }

            customerId = newCustomer.id;
          }

          // Insert sales record
          const { error } = await supabase
            .from('tbl_sales')
            .insert({
              order_id: row.order_id,
              Discount_code: row.Discount_code,
              Coach: row.Coach,
              BDM: row.BDM,
              Name_of_the_Coach: row.Name_of_the_Coach,
              Name_of_the_BDM: row.Name_of_the_BDM,
              Date: row.Date,
              Month: row.Month,
              amount: row.amount,
              customer_id: customerId,
              sales_history_id: uploadHistoryId,
              status: 1
            });

          if (error) {
            result.errors++;
            result.errorRows.push({
              rowIndex: row.rowIndex,
              data: row,
              reason: `Sales insert error: ${error.message}`
            });
          } else {
            result.inserted++;
          }
        } catch (error: any) {
          result.errors++;
          result.errorRows.push({
            rowIndex: row.rowIndex,
            data: row,
            reason: `Error: ${error?.message || 'Unknown error'}`
          });
        }
      } else {
        result.inserted++;
      }

      // Small delay to show progress
      if (processed % 100 === 0) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }

    setImportResult(result);
    setIsImporting(false);
    setStep('complete');

    if (!dryRun) {
      toast({
        title: "🎉 Import completed!",
        description: `Imported ${result.inserted} rows • Skipped ${result.skipped} • Errors ${result.errors}`,
      });
    }
  };

  const downloadErrorReport = () => {
    if (!importResult?.errorRows.length) return;

    const csvContent = [
      'Row,Order ID,Reason,Data',
      ...importResult.errorRows.map(error => 
        `${error.rowIndex},"${error.data.order_id}","${error.reason}","${JSON.stringify(error.data).replace(/"/g, '""')}"`
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-import-errors-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetUpload = () => {
    setFile(null);
    setParsedData([]);
    setPreviewData([]);
    setStep('upload');
    setImportResult(null);
    setImportProgress(0);
    setIsDryRun(true);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <FileSpreadsheet className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Sales Upload</h1>
      </div>

      {/* Step 1: Upload */}
      {step === 'upload' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Step 1: Upload Excel File
            </CardTitle>
            <CardDescription>
              Upload your .xlsx or .xls file (max 10MB, 50k rows). Required columns: Order ID, Date, Order value, Customer Name, Customer Mobile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <Input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileUpload}
                disabled={isUploading}
                className="w-full max-w-md mx-auto"
              />
              {isUploading && (
                <div className="mt-4">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-2 text-sm text-muted-foreground">Parsing file...</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Preview */}
      {step === 'preview' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Step 2: Preview Data</CardTitle>
              <CardDescription>
                Showing first 10 rows of {parsedData.length} total rows. 
                Valid: {parsedData.filter(r => r.isValid).length}, 
                Invalid: {parsedData.filter(r => !r.isValid).length}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Row</TableHead>
                        <TableHead>Order ID</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Mobile</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Coach</TableHead>
                        <TableHead>BDM</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.map((row) => (
                        <TableRow key={row.rowIndex}>
                          <TableCell>{row.rowIndex}</TableCell>
                          <TableCell>{row.order_id}</TableCell>
                          <TableCell>{row.Date}</TableCell>
                          <TableCell>{row.Customer_Name}</TableCell>
                          <TableCell>{row.Customer_Mobile}</TableCell>
                          <TableCell>₹{row.amount.toLocaleString('en-IN')}</TableCell>
                          <TableCell>{row.Name_of_the_Coach}</TableCell>
                          <TableCell>{row.Name_of_the_BDM}</TableCell>
                          <TableCell>
                            {row.isValid ? (
                              <Badge variant="secondary">Valid</Badge>
                            ) : (
                              <Badge variant="destructive" title={row.errors.join(', ')}>
                                Invalid
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Button 
              variant="outline" 
              onClick={resetUpload}
              title="Clear current upload and start with a new file"
            >
              <Undo className="h-4 w-4 mr-2" />
              Start Over
            </Button>
            <Button 
              onClick={() => {
                setIsDryRun(true);
                performImport(true);
              }}
              disabled={isImporting}
              title="Preview the import without saving to database to check for errors"
            >
              Preview Import (Dry Run)
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Import Progress */}
      {isImporting && (
        <Card>
          <CardHeader>
            <CardTitle>Importing Data...</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={importProgress} className="w-full" />
            <p className="text-sm text-muted-foreground mt-2">
              Processing row {Math.round((importProgress / 100) * parsedData.length)} of {parsedData.length}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Results */}
      {step === 'complete' && importResult && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-500" />
                {isDryRun ? 'Preview Complete' : 'Import Complete! 🎉'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{importResult.inserted}</div>
                  <div className="text-sm text-muted-foreground">
                    {isDryRun ? 'Will Insert' : 'Inserted'}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">{importResult.skipped}</div>
                  <div className="text-sm text-muted-foreground">Skipped</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">{importResult.errors}</div>
                  <div className="text-sm text-muted-foreground">Errors</div>
                </div>
              </div>

              {!isDryRun && (
                <div className="text-center text-lg font-semibold text-green-600 mb-4">
                  Imported {importResult.inserted.toLocaleString()} rows • Skipped {importResult.skipped} • Errors {importResult.errors}
                </div>
              )}

              <Separator className="my-4" />

              <div className="flex gap-4">
                <Button 
                  variant="outline" 
                  onClick={resetUpload}
                  title="Clear current upload and start with a new file"
                >
                  <Undo className="h-4 w-4 mr-2" />
                  Start Over
                </Button>
                
                {importResult.errorRows.length > 0 && (
                  <Button 
                    variant="outline" 
                    onClick={downloadErrorReport}
                    title="Download a detailed report of all import errors"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Error Report
                  </Button>
                )}

                {isDryRun && (
                  <Button 
                    onClick={() => {
                      setIsDryRun(false);
                      performImport(false);
                    }}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Confirm Import
                  </Button>
                )}
              </div>

              {isDryRun && (
                <Alert className="mt-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    This was a preview. Click "Confirm Import" to actually insert the data into the database.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default SalesUpload;