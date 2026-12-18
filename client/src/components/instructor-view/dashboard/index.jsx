import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DollarSign, Users } from "lucide-react";

function InstructorDashboard({ listOfCourses }) {
  const courses = Array.isArray(listOfCourses) ? listOfCourses : [];
  const courseSummaries = courses.map((course) => {
    const enrollmentCount = Number(course.enrollmentCount) || 0;
    const price = Number(course.pricing) || 0;

    return {
      id: course._id,
      title: course.title || "Untitled course",
      enrollmentCount,
      price,
      estimatedRevenue: enrollmentCount * price,
    };
  });
  const totalStudents = courseSummaries.reduce(
    (total, course) => total + course.enrollmentCount,
    0
  );
  const estimatedRevenue = courseSummaries.reduce(
    (total, course) => total + course.estimatedRevenue,
    0
  );

  const config = [
    {
      icon: Users,
      label: "Enrolled Students",
      value: totalStudents,
    },
    {
      icon: DollarSign,
      label: "Estimated Revenue",
      value: `$${estimatedRevenue.toFixed(2)}`,
    },
  ];

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {config.map((item, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {item.label}
              </CardTitle>
              <item.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{item.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Enrollment by Course</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader>
                <TableRow>
                  <TableHead>Course Name</TableHead>
                  <TableHead>Enrolled Students</TableHead>
                  <TableHead>Current Price</TableHead>
                  <TableHead>Estimated Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courseSummaries.length ? (
                  courseSummaries.map((course, index) => (
                    <TableRow key={course.id || `${course.title}-${index}`}>
                      <TableCell className="font-medium">{course.title}</TableCell>
                      <TableCell>{course.enrollmentCount}</TableCell>
                      <TableCell>${course.price.toFixed(2)}</TableCell>
                      <TableCell>${course.estimatedRevenue.toFixed(2)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No courses yet. Create a course to see enrollment details.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default InstructorDashboard;
